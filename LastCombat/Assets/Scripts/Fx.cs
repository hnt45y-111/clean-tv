using System;
using System.Collections.Generic;
using UnityEngine;

namespace LastCombat
{
    /// <summary>Pooled particle effects: one persistent ParticleSystem per kind, emitted with Emit().</summary>
    public static class Fx
    {
        static ParticleSystem sparks, goo, smoke, flash;
        static Transform root;

        public static void Init(Transform parent)
        {
            root = new GameObject("FX").transform;
            root.SetParent(parent, false);
            var soft = Tex.Soft();
            sparks = Make("sparks", Mats.Additive(Color.white, soft), 600, 1.2f, true);
            goo = Make("goo", Mats.Additive(Color.white, soft), 800, 1.6f, true);
            smoke = Make("smoke", Mats.Additive(new Color(0.25f, 0.25f, 0.28f, 0.5f), soft), 200, -0.15f, false);
            flash = Make("flash", Mats.Additive(Color.white, soft), 60, 0f, false);
        }

        static ParticleSystem Make(string name, Material mat, int max, float gravity, bool shrink)
        {
            var go = new GameObject(name);
            go.transform.SetParent(root, false);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.loop = true;
            main.playOnAwake = false;
            main.maxParticles = max;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startSpeed = 0f;
            main.gravityModifier = gravity;
            var em = ps.emission; em.enabled = false;
            var sh = ps.shape; sh.enabled = false;

            var col = ps.colorOverLifetime; col.enabled = true;
            var g = new Gradient();
            g.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                      new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(0f, 1f) });
            col.color = g;

            var sz = ps.sizeOverLifetime; sz.enabled = true;
            sz.size = new ParticleSystem.MinMaxCurve(1f, shrink
                ? new AnimationCurve(new Keyframe(0, 1), new Keyframe(1, 0.1f))
                : new AnimationCurve(new Keyframe(0, 0.6f), new Keyframe(1, 1.4f)));

            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = mat;
            r.renderMode = ParticleSystemRenderMode.Billboard;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            ps.Play();
            return ps;
        }

        static void E(ParticleSystem ps, Vector3 pos, Vector3 vel, Color c, float size, float life)
        {
            var ep = new ParticleSystem.EmitParams();
            ep.position = pos; ep.velocity = vel; ep.startColor = c; ep.startSize = size; ep.startLifetime = life;
            ps.Emit(ep, 1);
        }

        public static void Sparks(Vector3 p, Color c, int n)
        {
            for (int i = 0; i < n; i++)
                E(sparks, p, UnityEngine.Random.insideUnitSphere * 5f + Vector3.up * 2f, c * 2f, UnityEngine.Random.Range(0.1f, 0.25f), UnityEngine.Random.Range(0.25f, 0.6f));
        }

        public static void Goo(Vector3 p, Color c, int n)
        {
            for (int i = 0; i < n; i++)
                E(goo, p, UnityEngine.Random.insideUnitSphere * 4f + Vector3.up * 3f, c, UnityEngine.Random.Range(0.15f, 0.4f), UnityEngine.Random.Range(0.4f, 0.9f));
        }

        public static void Boom(Vector3 p, float radius, Color c)
        {
            E(flash, p + Vector3.up, Vector3.zero, c * 3f, radius * 2.2f, 0.25f);
            E(flash, p + Vector3.up * 0.5f, Vector3.zero, Color.white * 2f, radius * 1.2f, 0.15f);
            for (int i = 0; i < 10; i++)
                E(smoke, p + UnityEngine.Random.insideUnitSphere * radius * 0.4f, new Vector3(UnityEngine.Random.Range(-1f, 1f), UnityEngine.Random.Range(1f, 3f), UnityEngine.Random.Range(-1f, 1f)), Color.white, radius * UnityEngine.Random.Range(0.7f, 1.2f), UnityEngine.Random.Range(0.8f, 1.4f));
            for (int i = 0; i < 28; i++)
                E(sparks, p + Vector3.up * 0.5f, UnityEngine.Random.insideUnitSphere * radius * 2.2f + Vector3.up * 3f, c * 2.5f, UnityEngine.Random.Range(0.12f, 0.3f), UnityEngine.Random.Range(0.4f, 0.9f));
        }
    }

    /// <summary>Tiny procedural sound effects so the game has audio with zero imported assets.</summary>
    public static class Sfx
    {
        static AudioSource src;
        static Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        const int SR = 22050;

        public static void Init(GameObject go)
        {
            src = go.AddComponent<AudioSource>();
            src.playOnAwake = false;
            var rnd = new System.Random(5);
            Func<float> n = () => (float)(rnd.NextDouble() * 2 - 1);

            Add("shot", 0.07f, (t, k) => n() * 0.5f * Mathf.Exp(-k * 7f) + Mathf.Sin(t * 900f) * 0.3f * Mathf.Exp(-k * 9f));
            Add("hit", 0.06f, (t, k) => (n() * 0.4f + Mathf.Sin(t * 320f) * 0.5f) * Mathf.Exp(-k * 6f));
            Add("boom", 0.7f, (t, k) => (n() * 0.7f + Mathf.Sin(t * 70f * (1f - k * 0.5f)) * 1f) * Mathf.Exp(-k * 4f));
            Add("pick", 0.28f, (t, k) => Mathf.Sin(t * (k < 0.5f ? 660f : 990f) * 2f * Mathf.PI * 0.5f) * 0.5f * (1f - k));
            Add("win", 0.9f, (t, k) => Mathf.Sin(t * 2f * Mathf.PI * (k < 0.33f ? 523f : k < 0.66f ? 659f : 784f)) * 0.45f * (1f - k));
            Add("lose", 0.9f, (t, k) => Mathf.Sin(t * 2f * Mathf.PI * (300f - k * 160f)) * 0.5f * (1f - k));
            Add("slam", 0.5f, (t, k) => (n() * 0.5f + Mathf.Sin(t * 45f * 2f * Mathf.PI)) * Mathf.Exp(-k * 5f));
        }

        static void Add(string name, float dur, Func<float, float, float> f)
        {
            int len = (int)(SR * dur);
            var data = new float[len];
            for (int i = 0; i < len; i++) data[i] = Mathf.Clamp(f(i / (float)SR, i / (float)len), -1f, 1f);
            var c = AudioClip.Create(name, len, 1, SR, false);
            c.SetData(data, 0);
            clips[name] = c;
        }

        public static void Play(string name, float vol = 1f, float pitch = 1f)
        {
            AudioClip c;
            if (src == null || !clips.TryGetValue(name, out c)) return;
            src.pitch = pitch * UnityEngine.Random.Range(0.94f, 1.06f);
            src.PlayOneShot(c, vol);
        }
    }
}
