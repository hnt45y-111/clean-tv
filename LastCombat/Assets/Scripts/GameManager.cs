using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace LastCombat
{
    /// <summary>Entry point. Drop this on one empty GameObject in an empty scene: it builds the camera, lighting, post-processing, arena, squad, battle and UI at runtime.</summary>
    public class GameManager : MonoBehaviour
    {
        public static GameManager I;

        public GState State = GState.Menu;
        public int Level = 1;
        public Squad Squad;
        public Battle Battle;
        public GameUI UI;

        Camera cam;
        Light sun;
        float shake;
        readonly List<Light> torches = new List<Light>();
        readonly List<Light> crystalLights = new List<Light>();
        readonly List<Material> crystalMats = new List<Material>();
        Material floorM, wallM, torchM;
        Theme theme;

        void Awake()
        {
            I = this;
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Screen.orientation = ScreenOrientation.Portrait;
            Build();
        }

        void Start() { ShowMenu(); }

        // ------------------------------------------------------------ build the world
        void Build()
        {
            Sfx.Init(gameObject);
            Fx.Init(transform);
            BuildCamera();
            BuildPostFx();
            BuildLights();
            BuildArena();

            var sqGo = new GameObject("Squad");
            sqGo.transform.SetParent(transform, false);
            Squad = sqGo.AddComponent<Squad>();
            Squad.Init();

            var bGo = new GameObject("Battle");
            bGo.transform.SetParent(transform, false);
            Battle = bGo.AddComponent<Battle>();
            Battle.Init();

            var uiGo = new GameObject("UI");
            uiGo.transform.SetParent(transform, false);
            UI = uiGo.AddComponent<GameUI>();
            UI.Init(this);
        }

        void BuildCamera()
        {
            var old = Camera.main;
            if (old != null) Destroy(old.gameObject);
            var go = new GameObject("MainCamera");
            go.tag = "MainCamera";
            cam = go.AddComponent<Camera>();
            go.AddComponent<AudioListener>();
            cam.fieldOfView = 68f;
            cam.nearClipPlane = 0.3f;
            cam.farClipPlane = 140f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.allowHDR = true;
            cam.allowMSAA = true;
            var cd = cam.GetUniversalAdditionalCameraData();
            cd.renderPostProcessing = true;
            cd.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            cd.antialiasingQuality = AntialiasingQuality.High;
            PlaceCamera(0f);
        }

        void PlaceCamera(float squadX)
        {
            var basePos = new Vector3(squadX * 0.25f, 18f, -15f);
            cam.transform.position = basePos;
            cam.transform.rotation = Quaternion.LookRotation(new Vector3(squadX * 0.1f, 0f, 12f) - basePos);
        }

        void BuildPostFx()
        {
            var go = new GameObject("PostFX");
            go.transform.SetParent(transform, false);
            var vol = go.AddComponent<Volume>();
            vol.isGlobal = true;
            var prof = ScriptableObject.CreateInstance<VolumeProfile>();
            vol.sharedProfile = prof;

            var bloom = prof.Add<Bloom>(true);
            bloom.threshold.Override(0.85f);
            bloom.intensity.Override(1.5f);
            bloom.scatter.Override(0.7f);
            bloom.highQualityFiltering.Override(true);

            var tm = prof.Add<Tonemapping>(true);
            tm.mode.Override(TonemappingMode.ACES);

            var ca = prof.Add<ColorAdjustments>(true);
            ca.postExposure.Override(0.25f);
            ca.contrast.Override(18f);
            ca.saturation.Override(14f);

            var vig = prof.Add<Vignette>(true);
            vig.intensity.Override(0.38f);
            vig.smoothness.Override(0.5f);

            var cab = prof.Add<ChromaticAberration>(true);
            cab.intensity.Override(0.12f);

            var grain = prof.Add<FilmGrain>(true);
            grain.type.Override(FilmGrainLookup.Thin1);
            grain.intensity.Override(0.12f);
        }

        void BuildLights()
        {
            var go = new GameObject("Sun");
            go.transform.SetParent(transform, false);
            go.transform.rotation = Quaternion.Euler(55f, -25f, 0f);
            sun = go.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.1f;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.8f;
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Exponential;
            RenderSettings.fogDensity = 0.016f;
        }

        void BuildArena()
        {
            var root = new GameObject("Arena").transform;
            root.SetParent(transform, false);

            floorM = Mats.Lit(Color.white, 0.25f);
            var cobble = Tex.Cobble();
            floorM.SetTexture("_BaseMap", cobble);
            floorM.SetTexture("_MainTex", cobble);
            floorM.SetTextureScale("_BaseMap", new Vector2(3f, 22f));
            floorM.SetTextureScale("_MainTex", new Vector2(3f, 22f));
            Util.Prim(PrimitiveType.Cube, root, new Vector3(0, -0.25f, 38f), new Vector3(15f, 0.5f, 130f), floorM);

            wallM = Mats.Lit(Color.white, 0.2f);
            torchM = Mats.Glow(new Color(1f, 0.55f, 0.15f), 4f);
            Util.Prim(PrimitiveType.Cube, root, new Vector3(-8.6f, 1.6f, 38f), new Vector3(1.6f, 3.2f, 130f), wallM);
            Util.Prim(PrimitiveType.Cube, root, new Vector3(8.6f, 1.6f, 38f), new Vector3(1.6f, 3.2f, 130f), wallM);

            for (int i = 0; i < 12; i++)
            {
                float z = -6f + i * 9f;
                foreach (float sx in new[] { -1f, 1f })
                {
                    Util.Prim(PrimitiveType.Cube, root, new Vector3(sx * 7.7f, 2.3f, z), new Vector3(1.0f, 4.6f, 1.0f), wallM);
                    Util.Prim(PrimitiveType.Cube, root, new Vector3(sx * 7.5f, 4.7f, z), new Vector3(1.5f, 0.4f, 1.5f), wallM);
                    if (i % 2 == 0 && i < 8)
                    {
                        Util.Prim(PrimitiveType.Sphere, root, new Vector3(sx * 7.0f, 2.6f, z), Vector3.one * 0.28f, torchM);
                        var lg = new GameObject("Torch");
                        lg.transform.SetParent(root, false);
                        lg.transform.position = new Vector3(sx * 6.6f, 2.8f, z);
                        var l = lg.AddComponent<Light>();
                        l.type = LightType.Point; l.range = 11f; l.intensity = 4f; l.shadows = LightShadows.None;
                        l.color = new Color(1f, 0.6f, 0.25f);
                        torches.Add(l);
                    }
                }
            }

            // glowing crystals near the squad, like in the ad
            for (int s = -1; s <= 1; s += 2)
            {
                var cm = Mats.Glow(Color.green, 2.5f);
                crystalMats.Add(cm);
                var c = new GameObject("Crystal").transform;
                c.SetParent(root, false);
                c.position = new Vector3(s * 6.8f, 0f, -4f);
                Util.Prim(PrimitiveType.Cube, c, new Vector3(0, 0.9f, 0), new Vector3(0.6f, 1.8f, 0.6f), cm, new Vector3(8, 40, 12));
                Util.Prim(PrimitiveType.Cube, c, new Vector3(0.5f, 0.5f, 0.2f), new Vector3(0.4f, 1.1f, 0.4f), cm, new Vector3(-10, 10, -22));
                var lg = new GameObject("CrystalLight");
                lg.transform.SetParent(c, false);
                lg.transform.localPosition = new Vector3(0, 1.2f, 0);
                var l = lg.AddComponent<Light>();
                l.type = LightType.Point; l.range = 9f; l.intensity = 5f; l.shadows = LightShadows.None;
                crystalLights.Add(l);
            }

            // scattered skulls / bones along the walls (static-batched into one draw call)
            var skullM = Mats.Lit(new Color(0.9f, 0.88f, 0.8f), 0.3f);
            var decor = new GameObject("Decor").transform;
            decor.SetParent(root, false);
            var rnd = new System.Random(3);
            for (int i = 0; i < 90; i++)
            {
                float sx = rnd.Next(0, 2) == 0 ? -1f : 1f;
                var p = new Vector3(sx * (6.6f + (float)rnd.NextDouble() * 0.7f), 0.15f, -8f + (float)rnd.NextDouble() * 100f);
                float sz = 0.18f + (float)rnd.NextDouble() * 0.22f;
                Util.Prim(PrimitiveType.Sphere, decor, p, new Vector3(sz, sz * 0.9f, sz), skullM);
            }
            StaticBatchingUtility.Combine(decor.gameObject);
        }

        // ------------------------------------------------------------ theme
        public void ApplyTheme(Theme th)
        {
            theme = th;
            RenderSettings.ambientLight = th.ambient;
            RenderSettings.fogColor = th.fog;
            cam.backgroundColor = th.fog;
            Mats.SetColor(floorM, th.floor);
            Mats.SetColor(wallM, th.wall);
            sun.color = Color.Lerp(Color.white, th.ambient, 0.5f);
            for (int i = 0; i < crystalMats.Count; i++)
            {
                Mats.SetColor(crystalMats[i], th.crystal * 0.5f);
                Mats.SetEmission(crystalMats[i], th.crystal * 2.5f);
            }
            for (int i = 0; i < crystalLights.Count; i++) crystalLights[i].color = th.crystal;
            Battle.ApplyTheme(th);
        }

        // ------------------------------------------------------------ flow
        int StartSquad() { return 3 + Save.Up("squad"); }

        public void ShowMenu()
        {
            State = GState.Menu;
            Level = Save.Level;
            ApplyTheme(Themes.Get((Level - 1) / 5));
            Battle.Clear();
            Squad.ResetSquad(StartSquad());
            UI.ShowMenu();
        }

        public void StartLevel()
        {
            var def = LevelGen.Make(Level);
            ApplyTheme(Themes.Get(def.theme));
            Battle.Begin(def);
            Squad.ResetSquad(StartSquad());
            State = GState.Playing;
            UI.ShowHud(def, Themes.Get(def.theme).name);
        }

        public void Win()
        {
            if (State != GState.Playing) return;
            State = GState.Win;
            int gained = 25 + Level * 10 + Mathf.RoundToInt(Battle.RunCoins);
            Save.Coins += gained;
            Save.Level = Level + 1;
            Sfx.Play("win", 1f);
            UI.ShowResult(true, gained, Battle.Kills);
        }

        public void Lose()
        {
            if (State != GState.Playing) return;
            State = GState.Lose;
            int gained = Mathf.RoundToInt(Battle.RunCoins * 0.5f);
            Save.Coins += gained;
            Sfx.Play("lose", 1f);
            UI.ShowResult(false, gained, Battle.Kills);
        }

        public void NextLevel() { Level = Save.Level; StartLevel(); }
        public void Retry() { StartLevel(); }

        public void Shake(float amount) { shake = Mathf.Max(shake, amount); }

        // ------------------------------------------------------------ per-frame
        void LateUpdate()
        {
            float x = Squad != null ? Squad.transform.position.x : 0f;
            PlaceCamera(x);
            if (shake > 0.001f)
            {
                cam.transform.position += Random.insideUnitSphere * shake;
                shake = Mathf.MoveTowards(shake, 0f, Time.deltaTime * 1.6f);
            }
            for (int i = 0; i < torches.Count; i++)
                torches[i].intensity = 3.6f + Mathf.PerlinNoise(Time.time * 6f, i * 3.1f) * 1.6f;
        }
    }
}
