using System.Collections.Generic;
using UnityEngine;

namespace LastCombat
{
    public class Z
    {
        public Transform t, body;
        public ZType type;
        public float hp, maxHp, speed, radius, phase, flash, atkT, sumT, scale, baseX;
        public int soldierDmg;
        public bool dead;
    }

    public class GateO
    {
        public Transform t;
        public TextMesh hpText;
        public float hp, maxHp, amount;
        public RewardType type;
        public int shown = -1;
    }

    class BulletO { public Transform t; public float dmg; }

    /// <summary>Owns zombies, bullets and reward blocks. Everything is updated in a few tight loops (no per-object MonoBehaviours) so hundreds of enemies stay cheap.</summary>
    public class Battle : MonoBehaviour
    {
        public const float SpawnZ = 48f;
        public const float BulletSpeed = 48f;
        public const float GateSpeed = 1.3f;
        public const float CamPitch = 34f;

        public LevelDef Level;
        public Z Boss;
        public int Kills;
        public float RunCoins, Progress;
        public int Alive { get { return zs.Count; } }

        float t, incomeMul = 1f;
        int si, gi;
        readonly List<Z> zs = new List<Z>();
        readonly List<BulletO> bs = new List<BulletO>();
        readonly List<GateO> gates = new List<GateO>();
        readonly Stack<BulletO> bulletPool = new Stack<BulletO>();
        readonly Dictionary<ZType, Stack<Z>> zPool = new Dictionary<ZType, Stack<Z>>();
        readonly Dictionary<RewardType, Material> gateMats = new Dictionary<RewardType, Material>();
        Material skinM, runM, tankM, exM, bossM, eyeM, bulletM, plateM;
        Transform root;
        Theme theme;

        // ------------------------------------------------------------ setup
        public void Init()
        {
            root = new GameObject("BattleRoot").transform;
            root.SetParent(transform, false);
            skinM = Mats.Lit(Color.white, 0.25f);
            runM = Mats.Lit(Color.white, 0.25f);
            tankM = Mats.Lit(Color.white, 0.3f);
            exM = Mats.Lit(new Color(1f, 0.45f, 0.1f), 0.4f);
            Mats.SetEmission(exM, new Color(1.6f, 0.5f, 0.05f));
            bossM = Mats.Lit(Color.white, 0.35f);
            eyeM = Mats.Glow(Color.red, 3f);
            bulletM = Mats.Glow(new Color(1f, 0.7f, 0.15f), 4f);
            plateM = Mats.Lit(new Color(0.08f, 0.08f, 0.1f), 0.6f, 0.6f);
            gateMats[RewardType.Squad] = GateMat(new Color(0.1f, 0.4f, 1f));
            gateMats[RewardType.Damage] = GateMat(new Color(1f, 0.45f, 0.1f));
            gateMats[RewardType.Rate] = GateMat(new Color(1f, 0.85f, 0.1f));
            gateMats[RewardType.Shield] = GateMat(new Color(0.1f, 0.85f, 0.9f));
            gateMats[RewardType.Nuke] = GateMat(new Color(0.9f, 0.1f, 0.15f));
        }

        static Material GateMat(Color c)
        {
            var m = Mats.Lit(c * 0.8f, 0.5f);
            Mats.SetEmission(m, c * 0.7f);
            return m;
        }

        public void ApplyTheme(Theme th)
        {
            theme = th;
            Mats.SetColor(skinM, th.skin);
            Mats.SetColor(runM, Color.Lerp(th.skin, th.eye, 0.35f));
            Mats.SetColor(tankM, th.skin * 0.55f);
            Mats.SetColor(bossM, Color.Lerp(th.skin, th.eye, 0.55f) * 0.8f);
            Mats.SetEmission(bossM, th.eye * 0.35f);
            Mats.SetColor(eyeM, th.eye);
            Mats.SetEmission(eyeM, th.eye * 3.5f);
            // zombies prebuilt in the pool keep sharing these materials, so they recolor automatically
        }

        // ------------------------------------------------------------ level flow
        public void Begin(LevelDef d)
        {
            Clear();
            Level = d;
            t = 0; si = 0; gi = 0; Kills = 0; RunCoins = 0; Progress = 0; Boss = null;
            incomeMul = 1f + 0.10f * Save.Up("income");
        }

        public void Clear()
        {
            for (int i = 0; i < zs.Count; i++) Release(zs[i]);
            zs.Clear();
            for (int i = 0; i < bs.Count; i++) { bs[i].t.gameObject.SetActive(false); bulletPool.Push(bs[i]); }
            bs.Clear();
            for (int i = 0; i < gates.Count; i++) Destroy(gates[i].t.gameObject);
            gates.Clear();
            Boss = null;
        }

        void Update()
        {
            var gm = GameManager.I;
            if (gm == null || gm.State != GState.Playing || Level == null) return;
            float dt = Time.deltaTime;
            t += dt;

            while (si < Level.spawns.Count && Level.spawns[si].t <= t)
            {
                Spawn(Level.spawns[si].type, Level.spawns[si].x, SpawnZ + Random.value * 3f);
                si++;
            }
            while (gi < Level.gates.Count && Level.gates[gi].t <= t) { SpawnGate(Level.gates[gi]); gi++; }

            TickZombies(dt);
            TickBullets(dt);
            TickGates(dt);
            Cleanup();

            Progress = (Boss != null && Boss.maxHp > 0f) ? 1f - Boss.hp / Boss.maxHp : Mathf.Clamp01(t / Level.duration);
            if (gm.State == GState.Playing && si >= Level.spawns.Count && zs.Count == 0) gm.Win();
        }

        // ------------------------------------------------------------ zombies
        static void Stats(ZType ty, out float hp, out float speed, out float rad, out int sd, out float scale)
        {
            switch (ty)
            {
                case ZType.Runner:   hp = 6f;   speed = 4.8f; rad = 0.45f; sd = 1;  scale = 0.85f; break;
                case ZType.Tank:     hp = 70f;  speed = 1.4f; rad = 0.9f;  sd = 4;  scale = 1.5f;  break;
                case ZType.Exploder: hp = 22f;  speed = 2.6f; rad = 0.7f;  sd = 3;  scale = 1.15f; break;
                case ZType.Boss:     hp = 650f; speed = 1.4f; rad = 2.2f;  sd = 0;  scale = 3.6f;  break;
                default:             hp = 10f;  speed = 2.3f; rad = 0.55f; sd = 1;  scale = 1f;    break;
            }
        }

        Z Spawn(ZType ty, float x, float z)
        {
            Stack<Z> st;
            if (!zPool.TryGetValue(ty, out st)) { st = new Stack<Z>(); zPool[ty] = st; }
            Z zb = st.Count > 0 ? st.Pop() : BuildZ(ty);
            float hp, sp, rad, sc; int sd;
            Stats(ty, out hp, out sp, out rad, out sd, out sc);
            zb.type = ty;
            zb.maxHp = zb.hp = hp * Level.hpScale;
            zb.speed = sp * (1f + Mathf.Min(Level.index, 30) * 0.012f) * Random.Range(0.9f, 1.1f);
            zb.radius = rad; zb.soldierDmg = sd; zb.scale = sc;
            zb.baseX = x; zb.phase = Random.value * 6f; zb.flash = 0f; zb.dead = false;
            zb.atkT = 1.5f; zb.sumT = 4f;
            zb.t.position = new Vector3(x, 0, z);
            zb.t.gameObject.SetActive(true);
            zs.Add(zb);
            if (ty == ZType.Boss) { Boss = zb; GameManager.I.UI.Toast("BOSS", new Color(1f, 0.25f, 0.2f)); Sfx.Play("slam", 1f, 0.6f); }
            return zb;
        }

        Z BuildZ(ZType ty)
        {
            var go = new GameObject("Z_" + ty);
            go.transform.SetParent(root, false);
            float s;
            { float h, sp, r; int sd; Stats(ty, out h, out sp, out r, out sd, out s); }
            go.transform.localScale = Vector3.one * s;
            go.transform.rotation = Quaternion.Euler(0, 180, 0); // faces the squad (-Z)

            var body = new GameObject("body").transform;
            body.SetParent(go.transform, false);
            Material m = ty == ZType.Tank ? tankM : ty == ZType.Runner ? runM : ty == ZType.Exploder ? exM : ty == ZType.Boss ? bossM : skinM;

            Util.Prim(PrimitiveType.Capsule, body, new Vector3(0, 0.9f, 0), new Vector3(0.7f, 0.9f, 0.7f), m);
            Util.Prim(PrimitiveType.Sphere, body, new Vector3(0, 1.95f, 0.05f), new Vector3(0.6f, 0.62f, 0.6f), m);
            Util.Prim(PrimitiveType.Sphere, body, new Vector3(-0.15f, 2.0f, 0.3f), Vector3.one * 0.12f, eyeM);
            Util.Prim(PrimitiveType.Sphere, body, new Vector3(0.15f, 2.0f, 0.3f), Vector3.one * 0.12f, eyeM);
            Util.Prim(PrimitiveType.Cube, body, new Vector3(-0.5f, 1.35f, 0.4f), new Vector3(0.16f, 0.16f, 0.85f), m, new Vector3(-12, 0, 0));
            Util.Prim(PrimitiveType.Cube, body, new Vector3(0.5f, 1.35f, 0.4f), new Vector3(0.16f, 0.16f, 0.85f), m, new Vector3(-12, 0, 0));

            if (ty == ZType.Tank)
            {
                Util.Prim(PrimitiveType.Sphere, body, new Vector3(-0.55f, 1.65f, 0), new Vector3(0.5f, 0.4f, 0.5f), plateM);
                Util.Prim(PrimitiveType.Sphere, body, new Vector3(0.55f, 1.65f, 0), new Vector3(0.5f, 0.4f, 0.5f), plateM);
            }
            if (ty == ZType.Exploder)
                Util.Prim(PrimitiveType.Sphere, body, new Vector3(0, 0.95f, 0.3f), new Vector3(0.6f, 0.6f, 0.4f), exM);
            if (ty == ZType.Boss)
            {
                Util.Prim(PrimitiveType.Cube, body, new Vector3(-0.3f, 2.45f, 0), new Vector3(0.12f, 0.5f, 0.12f), plateM, new Vector3(0, 0, 25));
                Util.Prim(PrimitiveType.Cube, body, new Vector3(0.3f, 2.45f, 0), new Vector3(0.12f, 0.5f, 0.12f), plateM, new Vector3(0, 0, -25));
                Util.Prim(PrimitiveType.Sphere, body, new Vector3(-0.62f, 1.6f, 0), new Vector3(0.55f, 0.45f, 0.55f), plateM);
                Util.Prim(PrimitiveType.Sphere, body, new Vector3(0.62f, 1.6f, 0), new Vector3(0.55f, 0.45f, 0.55f), plateM);
            }
            if (ty != ZType.Boss && ty != ZType.Tank) Util.NoShadows(go);

            go.SetActive(false);
            return new Z { t = go.transform, body = body, type = ty };
        }

        void Release(Z z)
        {
            z.t.gameObject.SetActive(false);
            Stack<Z> st;
            if (!zPool.TryGetValue(z.type, out st)) { st = new Stack<Z>(); zPool[z.type] = st; }
            st.Push(z);
        }

        void TickZombies(float dt)
        {
            var sq = GameManager.I.Squad;
            float sz = sq.transform.position.z;
            for (int i = 0; i < zs.Count; i++)
            {
                var z = zs[i];
                if (z.dead) continue;
                z.phase += dt * z.speed * 3f;
                var p = z.t.position;

                if (z.type == ZType.Boss)
                {
                    float stop = sz + 11f;
                    if (p.z > stop) p.z -= z.speed * dt;
                    else { z.atkT -= dt; if (z.atkT <= 0f) { z.atkT = 2.6f; BossSlam(z); } }
                    z.sumT -= dt;
                    if (z.sumT <= 0f)
                    {
                        z.sumT = 4.5f;
                        for (int k = 0; k < 4; k++) Spawn(ZType.Walker, Mathf.Clamp(p.x + (k - 1.5f) * 1.6f, -4.8f, 4.8f), p.z + 1.5f);
                    }
                }
                else
                {
                    p.z -= z.speed * dt;
                    p.x = Mathf.Clamp(p.x + Mathf.Sin(z.phase * 0.7f + z.baseX) * 0.35f * dt, -5.2f, 5.2f);
                    if (p.z <= sz + 1.3f) { HitSquad(z); continue; }
                }
                z.t.position = p;

                // procedural walk + hit flash punch
                z.flash = Mathf.Max(0f, z.flash - dt);
                float sc = 1f + z.flash * 2.5f;
                z.body.localScale = new Vector3(sc, sc, sc);
                z.body.localPosition = new Vector3(0, Mathf.Abs(Mathf.Sin(z.phase)) * 0.12f, 0);
                z.body.localRotation = Quaternion.Euler(0, 0, Mathf.Sin(z.phase) * 7f);
            }
        }

        void HitSquad(Z z)
        {
            var sq = GameManager.I.Squad;
            sq.Hurt(z.soldierDmg, z.t.position);
            if (z.type == ZType.Exploder) Explode(z.t.position, 3.5f, 20f + Level.index * 3f);
            GameManager.I.Shake(0.15f);
            Kill(z, false);
        }

        void BossSlam(Z b)
        {
            var sq = GameManager.I.Squad;
            Fx.Boom(b.t.position + new Vector3(0, 0, -2f), 3.5f, theme != null ? theme.eye : Color.red);
            GameManager.I.Shake(0.6f);
            Sfx.Play("slam", 1f);
            sq.Hurt(3 + Level.index / 4, sq.transform.position);
        }

        void Damage(Z z, float dmg)
        {
            if (z.dead) return;
            z.hp -= dmg;
            z.flash = 0.1f;
            if (z.hp <= 0f) Kill(z, true);
        }

        void Kill(Z z, bool reward)
        {
            if (z.dead) return;
            z.dead = true;
            var p = z.t.position + Vector3.up * 0.8f;
            Color gc = theme != null ? Color.Lerp(theme.skin, theme.accent, 0.4f) : Color.green;
            Fx.Goo(p, gc, z.type == ZType.Boss ? 60 : z.type == ZType.Tank ? 22 : 8);
            if (reward)
            {
                Kills++;
                float v = z.type == ZType.Boss ? 80f : z.type == ZType.Tank ? 6f : z.type == ZType.Exploder ? 3f : 1f;
                RunCoins += v * incomeMul;
            }
            if (z.type == ZType.Exploder && reward) Explode(z.t.position, 4.2f, 30f + Level.index * 6f);
            if (z.type == ZType.Boss)
            {
                Fx.Boom(z.t.position, 6f, theme != null ? theme.eye : Color.red);
                GameManager.I.Shake(0.8f);
                Sfx.Play("boom", 1f, 0.7f);
                if (Boss == z) Boss = null;
            }
        }

        void Explode(Vector3 pos, float radius, float dmg)
        {
            Fx.Boom(pos, radius, new Color(1f, 0.55f, 0.1f));
            GameManager.I.Shake(0.3f);
            Sfx.Play("boom", 0.8f);
            for (int i = 0; i < zs.Count; i++)
            {
                var o = zs[i];
                if (o.dead) continue;
                float d = Vector3.Distance(o.t.position, pos);
                if (d < radius + o.radius) Damage(o, dmg * (1f - Mathf.Clamp01(d / (radius + o.radius)) * 0.5f));
            }
        }

        void Cleanup()
        {
            for (int i = zs.Count - 1; i >= 0; i--)
            {
                if (!zs[i].dead) continue;
                Release(zs[i]);
                zs.RemoveAt(i);
            }
        }

        // ------------------------------------------------------------ bullets
        public void SpawnBullet(Vector3 pos, float dmg)
        {
            BulletO b;
            if (bulletPool.Count > 0) b = bulletPool.Pop();
            else
            {
                var tr = Util.Prim(PrimitiveType.Capsule, root, Vector3.zero, new Vector3(0.09f, 0.4f, 0.09f), bulletM, new Vector3(90, 0, 0));
                Util.NoShadows(tr.gameObject);
                b = new BulletO { t = tr };
            }
            b.dmg = dmg;
            b.t.position = pos;
            b.t.gameObject.SetActive(true);
            bs.Add(b);
        }

        void TickBullets(float dt)
        {
            for (int i = bs.Count - 1; i >= 0; i--)
            {
                var b = bs[i];
                var p = b.t.position;
                float z0 = p.z;
                p.z += BulletSpeed * dt;
                b.t.position = p;

                Z bestZ = null; float bestZd = 1e9f;
                for (int k = 0; k < zs.Count; k++)
                {
                    var z = zs[k];
                    if (z.dead) continue;
                    var zp = z.t.position;
                    if (Mathf.Abs(zp.x - p.x) > z.radius + 0.15f) continue;
                    if (zp.z + z.radius < z0 || zp.z - z.radius > p.z) continue;
                    if (zp.z < bestZd) { bestZd = zp.z; bestZ = z; }
                }
                GateO bestG = null; float bestGd = 1e9f;
                for (int k = 0; k < gates.Count; k++)
                {
                    var g = gates[k];
                    var gp = g.t.position;
                    if (Mathf.Abs(gp.x - p.x) > 1.55f) continue;
                    if (gp.z + 1.1f < z0 || gp.z - 1.1f > p.z) continue;
                    if (gp.z < bestGd) { bestGd = gp.z; bestG = g; }
                }

                bool used = false;
                if (bestZ != null && bestZd <= bestGd)
                {
                    Damage(bestZ, b.dmg);
                    Fx.Sparks(p, new Color(1f, 0.8f, 0.3f), 1);
                    if ((i & 3) == 0) Sfx.Play("hit", 0.15f);
                    used = true;
                }
                else if (bestG != null)
                {
                    bestG.hp -= b.dmg;
                    Fx.Sparks(p, new Color(0.6f, 0.9f, 1f), 1);
                    used = true;
                }

                if (used || p.z > SpawnZ + 12f)
                {
                    b.t.gameObject.SetActive(false);
                    bulletPool.Push(b);
                    bs.RemoveAt(i);
                }
            }
        }

        // ------------------------------------------------------------ reward blocks
        void SpawnGate(GateEv e)
        {
            var go = new GameObject("Gate_" + e.reward);
            go.transform.SetParent(root, false);
            go.transform.position = new Vector3(e.x, 0, SpawnZ);
            var mat = gateMats[e.reward];
            Util.Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.6f, 0), new Vector3(3.0f, 1.2f, 2.2f), mat);
            Util.Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 1.25f, 0), new Vector3(3.15f, 0.12f, 2.35f), plateM);
            Util.NoShadows(go);

            string label;
            switch (e.reward)
            {
                case RewardType.Squad: label = "+" + (int)e.amount + " SOLDIERS"; break;
                case RewardType.Damage: label = "+" + (int)e.amount + "% DAMAGE"; break;
                case RewardType.Rate: label = "+" + (int)e.amount + "% FIRE RATE"; break;
                case RewardType.Shield: label = "SHIELD"; break;
                default: label = "NUKE"; break;
            }

            var g = new GateO { t = go.transform, hp = e.hp, maxHp = e.hp, amount = e.amount, type = e.reward };
            g.hpText = MakeText(go.transform, new Vector3(0, 1.45f, -0.35f), 0.19f, 70, Color.white, ((int)e.hp).ToString());
            MakeText(go.transform, new Vector3(0, 1.4f, 0.55f), 0.085f, 60, new Color(1f, 1f, 0.8f), label);
            gates.Add(g);
        }

        static TextMesh MakeText(Transform parent, Vector3 lp, float charSize, int fontSize, Color c, string s)
        {
            var go = new GameObject("txt");
            go.transform.SetParent(parent, false);
            go.transform.localPosition = lp;
            go.transform.localRotation = Quaternion.Euler(CamPitch, 0, 0);
            var tm = go.AddComponent<TextMesh>();
            tm.font = Util.GetFont();
            tm.GetComponent<MeshRenderer>().sharedMaterial = tm.font.material;
            tm.text = s; tm.fontSize = fontSize; tm.characterSize = charSize;
            tm.anchor = TextAnchor.MiddleCenter; tm.alignment = TextAlignment.Center;
            tm.color = c; tm.fontStyle = FontStyle.Bold;
            return tm;
        }

        void TickGates(float dt)
        {
            var sq = GameManager.I.Squad;
            for (int i = gates.Count - 1; i >= 0; i--)
            {
                var g = gates[i];
                var p = g.t.position;
                p.z -= GateSpeed * dt;
                g.t.position = p;

                if (g.hp <= 0f) { GiveReward(g); Destroy(g.t.gameObject); gates.RemoveAt(i); continue; }
                if (p.z < sq.transform.position.z - 3f) { Destroy(g.t.gameObject); gates.RemoveAt(i); continue; }

                int shown = Mathf.CeilToInt(g.hp);
                if (shown != g.shown) { g.shown = shown; g.hpText.text = shown.ToString(); }
            }
        }

        void GiveReward(GateO g)
        {
            var sq = GameManager.I.Squad;
            var ui = GameManager.I.UI;
            var pos = g.t.position;
            Fx.Boom(pos, 1.6f, new Color(0.4f, 0.8f, 1f));
            Sfx.Play("pick", 0.8f);
            switch (g.type)
            {
                case RewardType.Squad: sq.Add((int)g.amount); ui.Toast("+" + (int)g.amount + " SOLDIERS", new Color(0.4f, 0.8f, 1f)); break;
                case RewardType.Damage: sq.damageMul *= 1f + g.amount / 100f; ui.Toast("DAMAGE +" + (int)g.amount + "%", new Color(1f, 0.55f, 0.2f)); break;
                case RewardType.Rate: sq.rateMul *= 1f + g.amount / 100f; ui.Toast("FIRE RATE +" + (int)g.amount + "%", new Color(1f, 0.9f, 0.2f)); break;
                case RewardType.Shield: sq.shield = 8f; ui.Toast("SHIELD", new Color(0.3f, 0.95f, 1f)); break;
                case RewardType.Nuke: Nuke(); break;
            }
        }

        void Nuke()
        {
            GameManager.I.UI.Toast("NUKE!", new Color(1f, 0.3f, 0.2f));
            GameManager.I.UI.Flash();
            GameManager.I.Shake(0.7f);
            Sfx.Play("boom", 1f, 0.8f);
            for (int i = 0; i < zs.Count; i++)
            {
                var z = zs[i];
                if (z.dead) continue;
                if (z.type == ZType.Boss) { Damage(z, z.maxHp * 0.12f); continue; }
                if ((i & 3) == 0) Fx.Boom(z.t.position, 1.5f, new Color(1f, 0.6f, 0.2f));
                Kill(z, true);
            }
        }
    }
}
