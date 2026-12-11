using System.Collections.Generic;
using UnityEngine;

namespace LastCombat
{
    /// <summary>The player's squad: drag left/right to move, it auto-fires. Only up to MaxVisible soldiers are drawn; damage scales with the real count.</summary>
    public class Squad : MonoBehaviour
    {
        const int MaxVisible = 36;

        public int count;
        public float damageMul = 1f, rateMul = 1f, shield;
        public float maxX = 5.4f;

        readonly List<Transform> soldiers = new List<Transform>();
        readonly List<Vector3> targets = new List<Vector3>();
        Material bodyM, headM, gunM, shieldM;
        Transform shieldT;
        float targetX, fireT, dragStartPtr, dragStartX;
        bool dragging;
        int volley;

        public void Init()
        {
            bodyM = Mats.Lit(new Color(0.1f, 0.35f, 0.95f), 0.5f);
            Mats.SetEmission(bodyM, new Color(0.05f, 0.2f, 0.8f));
            headM = Mats.Lit(new Color(0.85f, 0.85f, 0.95f), 0.6f, 0.3f);
            gunM = Mats.Lit(new Color(0.1f, 0.1f, 0.12f), 0.6f, 0.8f);
            shieldM = Mats.Additive(new Color(0.2f, 0.7f, 1f, 0.35f), null);
            shieldT = Util.Prim(PrimitiveType.Sphere, transform, new Vector3(0, 0.5f, -0.5f), Vector3.one * 5f, shieldM);
            shieldT.gameObject.SetActive(false);
            Util.NoShadows(shieldT.gameObject);
        }

        public void ResetSquad(int n)
        {
            count = n;
            damageMul = 1f + 0.10f * Save.Up("damage");
            rateMul = 1f + 0.06f * Save.Up("rate");
            shield = 0f;
            targetX = 0f;
            transform.position = new Vector3(0, 0, 0);
            Rebuild();
        }

        public void Add(int n) { count += n; Rebuild(); Fx.Sparks(transform.position + Vector3.up, new Color(0.3f, 0.7f, 1f), 24); }

        public void Hurt(int n, Vector3 from)
        {
            if (shield > 0f) { Fx.Sparks(from + Vector3.up, new Color(0.3f, 0.8f, 1f), 10); return; }
            count = Mathf.Max(0, count - n);
            Fx.Sparks(transform.position + Vector3.up, new Color(1f, 0.2f, 0.1f), 16);
            Sfx.Play("hit", 0.7f, 0.7f);
            Rebuild();
            if (count <= 0) GameManager.I.Lose();
        }

        void Rebuild()
        {
            int vis = Mathf.Min(count, MaxVisible);
            while (soldiers.Count < vis) { soldiers.Add(BuildSoldier()); targets.Add(Vector3.zero); }
            while (soldiers.Count > vis)
            {
                int last = soldiers.Count - 1;
                Destroy(soldiers[last].gameObject);
                soldiers.RemoveAt(last); targets.RemoveAt(last);
            }
            int cols = Mathf.Max(1, Mathf.CeilToInt(Mathf.Sqrt(vis * 1.5f)));
            for (int i = 0; i < vis; i++)
            {
                int row = i / cols, col = i % cols;
                targets[i] = new Vector3((col - (cols - 1) * 0.5f) * 0.5f + (row % 2) * 0.25f, 0f, -row * 0.55f);
            }
        }

        Transform BuildSoldier()
        {
            var root = new GameObject("Soldier").transform;
            root.SetParent(transform, false);
            Util.Prim(PrimitiveType.Capsule, root, new Vector3(0, 0.55f, 0), new Vector3(0.38f, 0.5f, 0.38f), bodyM);
            Util.Prim(PrimitiveType.Sphere, root, new Vector3(0, 1.2f, 0), new Vector3(0.34f, 0.34f, 0.34f), headM);
            Util.Prim(PrimitiveType.Cube, root, new Vector3(0.18f, 0.7f, 0.3f), new Vector3(0.08f, 0.1f, 0.55f), gunM);
            Util.NoShadows(root.gameObject);
            root.localPosition = Vector3.zero;
            return root;
        }

        void Update()
        {
            var gm = GameManager.I;
            for (int i = 0; i < soldiers.Count; i++)
            {
                var s = soldiers[i];
                s.localPosition = Vector3.Lerp(s.localPosition, targets[i], 10f * Time.deltaTime);
                s.localPosition += new Vector3(0, Mathf.Abs(Mathf.Sin(Time.time * 7f + i)) * 0.04f, 0);
            }

            if (shieldT != null)
            {
                shieldT.gameObject.SetActive(shield > 0f);
                if (shield > 0f) { shield -= Time.deltaTime; shieldT.localScale = Vector3.one * (4.6f + Mathf.Sin(Time.time * 8f) * 0.2f); }
            }

            if (gm == null || gm.State != GState.Playing) return;

            // ---- input: relative drag
            Vector2 p;
            if (Inp.Pointer(out p))
            {
                if (!dragging) { dragging = true; dragStartPtr = p.x; dragStartX = transform.position.x; }
                float dx = (p.x - dragStartPtr) / Mathf.Max(1f, Screen.width);
                targetX = Mathf.Clamp(dragStartX + dx * maxX * 2.8f, -maxX, maxX);
            }
            else dragging = false;

            var pos = transform.position;
            pos.x = Mathf.Lerp(pos.x, targetX, 14f * Time.deltaTime);
            transform.position = pos;

            // ---- auto fire
            fireT -= Time.deltaTime * rateMul;
            if (fireT <= 0f)
            {
                fireT += 0.13f;
                Volley();
            }
        }

        void Volley()
        {
            int vis = soldiers.Count;
            if (vis == 0) return;
            int shots = Mathf.Min(vis, 10);
            float dmg = damageMul * count / shots;
            for (int i = 0; i < shots; i++)
            {
                var s = soldiers[(volley + i * 3) % vis];
                GameManager.I.Battle.SpawnBullet(s.position + new Vector3(0.18f, 0.7f, 0.7f), dmg);
            }
            volley++;
            if (volley % 2 == 0) Sfx.Play("shot", 0.12f);
        }
    }
}
