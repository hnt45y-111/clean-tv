using System.Collections.Generic;
using UnityEngine;

namespace LastCombat
{
    public struct SpawnEv { public float t; public ZType type; public float x; }
    public struct GateEv { public float t; public float x; public RewardType reward; public float amount; public float hp; }

    public class LevelDef
    {
        public int index;
        public int theme;
        public float duration;
        public float hpScale;
        public bool bossLevel;
        public string title;
        public List<SpawnEv> spawns = new List<SpawnEv>();
        public List<GateEv> gates = new List<GateEv>();
    }

    /// <summary>Deterministic, endless level generator. 5 worlds x 5 levels, boss on every 5th level, difficulty keeps climbing.</summary>
    public static class LevelGen
    {
        public static LevelDef Make(int lvl)
        {
            var rng = new System.Random(lvl * 7919 + 13);
            var d = new LevelDef();
            d.index = lvl;
            d.theme = (lvl - 1) / 5;
            d.bossLevel = lvl % 5 == 0;
            d.hpScale = 1f + (lvl - 1) * 0.28f;
            d.duration = 28f + Mathf.Min(lvl, 40) * 0.8f;
            d.title = "LEVEL " + lvl;

            // ---- zombie packs
            float rate = 0.9f + lvl * 0.06f;
            float t = 1.5f;
            while (t < d.duration)
            {
                float r = (float)rng.NextDouble();
                ZType ty = ZType.Walker;
                int pack = 2 + rng.Next(0, 2 + lvl / 4);
                if (lvl >= 7 && r < 0.10f) { ty = ZType.Exploder; pack = 1 + rng.Next(0, 2); }
                else if (lvl >= 5 && r < 0.22f) { ty = ZType.Tank; pack = 1; }
                else if (lvl >= 3 && r < 0.40f) { ty = ZType.Runner; pack = 2 + rng.Next(0, 3); }

                float cx = Mathf.Lerp(-3.8f, 3.8f, (float)rng.NextDouble());
                for (int i = 0; i < pack; i++)
                {
                    var e = new SpawnEv();
                    e.t = t + i * 0.12f;
                    e.type = ty;
                    e.x = Mathf.Clamp(cx + ((float)rng.NextDouble() - 0.5f) * 2.4f, -4.8f, 4.8f);
                    d.spawns.Add(e);
                }
                t += (1f / rate) * (0.7f + (float)rng.NextDouble() * 0.6f);
            }

            // elite tank at mid level when no boss
            if (!d.bossLevel && lvl >= 8)
                d.spawns.Add(new SpawnEv { t = d.duration * 0.5f, type = ZType.Tank, x = 0f });

            if (d.bossLevel)
                d.spawns.Add(new SpawnEv { t = d.duration * 0.55f, type = ZType.Boss, x = 0f });

            d.spawns.Sort((a, b) => a.t.CompareTo(b.t));

            // ---- reward blocks along the side columns
            float gt = 2.0f;
            int side = rng.Next(0, 2);
            while (gt < d.duration * 0.8f)
            {
                float r = (float)rng.NextDouble();
                var g = new GateEv();
                g.t = gt;
                g.x = side == 0 ? -6.2f : 6.2f;
                side = 1 - side;
                if (r < 0.50f) { g.reward = RewardType.Squad; g.amount = 2 + lvl / 3 + rng.Next(0, 3); g.hp = g.amount * (10f + lvl * 3f); }
                else if (r < 0.67f) { g.reward = RewardType.Damage; g.amount = 10 + rng.Next(0, 6); g.hp = 30f + lvl * 12f; }
                else if (r < 0.84f) { g.reward = RewardType.Rate; g.amount = 8 + rng.Next(0, 5); g.hp = 30f + lvl * 12f; }
                else if (r < 0.93f) { g.reward = RewardType.Shield; g.amount = 8; g.hp = 25f + lvl * 9f; }
                else if (lvl >= 4) { g.reward = RewardType.Nuke; g.amount = 1; g.hp = 70f + lvl * 22f; }
                else { g.reward = RewardType.Squad; g.amount = 3; g.hp = 40f; }
                d.gates.Add(g);
                gt += 4.2f + (float)rng.NextDouble() * 2.5f;
            }
            return d;
        }
    }
}
