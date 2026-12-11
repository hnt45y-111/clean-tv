using UnityEngine;

namespace LastCombat
{
    public enum ZType { Walker, Runner, Tank, Exploder, Boss }
    public enum RewardType { Squad, Damage, Rate, Shield, Nuke }
    public enum GState { Menu, Playing, Win, Lose }

    // ---------------------------------------------------------------- themes
    public class Theme
    {
        public string name;
        public Color skin, eye, ambient, fog, floor, accent, wall, crystal;
    }

    public static class Themes
    {
        static Theme[] _all;
        static Color H(string h) { Color c; ColorUtility.TryParseHtmlString("#" + h, out c); return c; }

        static Theme T(string n, string skin, string eye, string amb, string fog, string floor, string acc, string wall, string cry)
        {
            return new Theme { name = n, skin = H(skin), eye = H(eye), ambient = H(amb), fog = H(fog), floor = H(floor), accent = H(acc), wall = H(wall), crystal = H(cry) };
        }

        public static Theme Get(int i)
        {
            if (_all == null)
            {
                _all = new[]
                {
                    T("CRYPT",       "e8e2d0", "ff3030", "33405a", "0a0d14", "9aa0b0", "3dff7a", "2c2733", "39ff6a"),
                    T("TOXIC SWAMP", "8fd04a", "ffee00", "2a4a30", "06130a", "6f8a5a", "b6ff00", "1d3324", "b6ff00"),
                    T("FROZEN",      "b8e8ff", "00e5ff", "3a5a80", "0a1626", "b0c8e0", "40d0ff", "233246", "40d0ff"),
                    T("INFERNO",     "d0603a", "ffcc00", "5a2a20", "160604", "8a5a4a", "ff6a1a", "3a1a14", "ff5a00"),
                    T("NEON CITY",   "c9a0ff", "ff40d0", "3a2a6a", "0c0618", "6a5a9a", "ff40d0", "2a1a4a", "40e0ff"),
                };
            }
            return _all[i % _all.Length];
        }
    }

    // ---------------------------------------------------------------- materials / textures
    public static class Mats
    {
        static Shader _lit, _add;

        public static Shader LitShader
        {
            get
            {
                if (_lit == null) _lit = Shader.Find("Universal Render Pipeline/Lit");
                if (_lit == null) _lit = Shader.Find("Standard");
                return _lit;
            }
        }

        public static Material Lit(Color c, float smooth = 0.35f, float metal = 0f)
        {
            var m = new Material(LitShader);
            SetColor(m, c);
            m.SetFloat("_Smoothness", smooth);
            m.SetFloat("_Glossiness", smooth);
            m.SetFloat("_Metallic", metal);
            return m;
        }

        public static void SetColor(Material m, Color c)
        {
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
        }

        public static void SetEmission(Material m, Color c)
        {
            m.EnableKeyword("_EMISSION");
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
            m.SetColor("_EmissionColor", c);
        }

        public static Material Glow(Color c, float intensity = 2f)
        {
            var m = Lit(c * 0.5f, 0.6f);
            SetEmission(m, c * intensity);
            return m;
        }

        public static Material Additive(Color tint, Texture tex)
        {
            if (_add == null) _add = Shader.Find("Legacy Shaders/Particles/Additive");
            if (_add == null) _add = Shader.Find("Sprites/Default");
            var m = new Material(_add);
            m.SetColor("_TintColor", tint);
            m.SetColor("_Color", tint);
            if (tex != null) m.mainTexture = tex;
            return m;
        }
    }

    public static class Tex
    {
        public static Texture2D Soft()
        {
            const int n = 64;
            var t = new Texture2D(n, n, TextureFormat.RGBA32, false);
            for (int y = 0; y < n; y++)
                for (int x = 0; x < n; x++)
                {
                    float dx = (x - n / 2f) / (n / 2f), dy = (y - n / 2f) / (n / 2f);
                    float a = Mathf.Clamp01(1f - Mathf.Sqrt(dx * dx + dy * dy));
                    a = a * a;
                    t.SetPixel(x, y, new Color(1, 1, 1, a));
                }
            t.Apply();
            t.wrapMode = TextureWrapMode.Clamp;
            return t;
        }

        public static Texture2D Cobble()
        {
            const int n = 256;
            var t = new Texture2D(n, n, TextureFormat.RGBA32, true);
            for (int y = 0; y < n; y++)
                for (int x = 0; x < n; x++)
                {
                    int row = y / 32;
                    int cx = (x + (row % 2) * 32) % 64;
                    int cy = y % 32;
                    int cell = ((x + (row % 2) * 32) / 64) * 31 + row * 17;
                    float rnd = Mathf.Abs(Mathf.Sin(cell * 12.9898f)) * 0.25f;
                    float v = 0.62f + rnd + 0.18f * Mathf.PerlinNoise(x * 0.09f, y * 0.09f);
                    if (cx < 3 || cy < 3) v = 0.14f;
                    else if (cx < 5 || cy < 5) v *= 1.12f; // lit edge
                    t.SetPixel(x, y, new Color(v, v, v, 1));
                }
            t.wrapMode = TextureWrapMode.Repeat;
            t.anisoLevel = 8;
            t.Apply();
            return t;
        }
    }

    // ---------------------------------------------------------------- helpers
    public static class Util
    {
        public static Transform Prim(PrimitiveType pt, Transform parent, Vector3 lp, Vector3 ls, Material m, Vector3 euler = default(Vector3))
        {
            var g = GameObject.CreatePrimitive(pt);
            var c = g.GetComponent<Collider>();
            if (c != null) Object.DestroyImmediate(c);
            g.transform.SetParent(parent, false);
            g.transform.localPosition = lp;
            g.transform.localScale = ls;
            g.transform.localEulerAngles = euler;
            g.GetComponent<Renderer>().sharedMaterial = m;
            return g.transform;
        }

        public static void NoShadows(GameObject go)
        {
            foreach (var r in go.GetComponentsInChildren<Renderer>())
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        }

        public static Font UiFont;
        public static Font GetFont()
        {
            if (UiFont != null) return UiFont;
            try { UiFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); } catch { }
            if (UiFont == null) { try { UiFont = Resources.GetBuiltinResource<Font>("Arial.ttf"); } catch { } }
            if (UiFont == null) UiFont = Font.CreateDynamicFontFromOSFont("Arial", 48);
            return UiFont;
        }
    }

    // ---------------------------------------------------------------- save data
    public static class Save
    {
        public const int MaxUp = 30;
        public static int Level { get { return PlayerPrefs.GetInt("lc_lvl", 1); } set { PlayerPrefs.SetInt("lc_lvl", value); PlayerPrefs.Save(); } }
        public static int Coins { get { return PlayerPrefs.GetInt("lc_coins", 0); } set { PlayerPrefs.SetInt("lc_coins", value); PlayerPrefs.Save(); } }
        public static int Up(string k) { return PlayerPrefs.GetInt("lc_up_" + k, 0); }
        public static void SetUp(string k, int v) { PlayerPrefs.SetInt("lc_up_" + k, v); PlayerPrefs.Save(); }
        public static int Cost(string k) { int u = Up(k); return 40 + u * 45 + u * u * 6; }
    }

    // ---------------------------------------------------------------- input (works with old + new Input System)
    public static class Inp
    {
        public static bool Pointer(out Vector2 pos)
        {
#if ENABLE_INPUT_SYSTEM
            var p = UnityEngine.InputSystem.Pointer.current;
            if (p == null) { pos = Vector2.zero; return false; }
            pos = p.position.ReadValue();
            return p.press.isPressed;
#else
            if (Input.touchCount > 0) { pos = Input.GetTouch(0).position; return true; }
            pos = Input.mousePosition;
            return Input.GetMouseButton(0);
#endif
        }
    }
}
