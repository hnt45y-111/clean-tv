#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace LastCombat.EditorTools
{
    /// <summary>One click: URP asset, shader list, Main scene, build settings and Android player settings.</summary>
    public static class ProjectSetup
    {
        [MenuItem("Last Combat/Setup Project (URP + Scene + Android)")]
        public static void Run()
        {
            Directory.CreateDirectory("Assets/Settings");
            Directory.CreateDirectory("Assets/Scenes");

            // ---- URP asset with high-quality settings
            var rd = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rd, "Assets/Settings/LC_Renderer.asset");
            var urp = UniversalRenderPipelineAsset.Create(rd);
            urp.supportsHDR = true;
            urp.msaaSampleCount = 4;
            urp.shadowDistance = 55f;
            AssetDatabase.CreateAsset(urp, "Assets/Settings/LC_URP.asset");

#if UNITY_6000_0_OR_NEWER
            GraphicsSettings.defaultRenderPipeline = urp;
#else
            GraphicsSettings.renderPipelineAsset = urp;
#endif
            int current = QualitySettings.GetQualityLevel();
            for (int i = 0; i < QualitySettings.names.Length; i++)
            {
                QualitySettings.SetQualityLevel(i, false);
                QualitySettings.renderPipeline = urp;
            }
            QualitySettings.SetQualityLevel(current, false);

            // ---- shaders that are looked up by name at runtime must survive build stripping
            string[] shaders =
            {
                "Universal Render Pipeline/Lit", "Legacy Shaders/Particles/Additive", "Sprites/Default",
                "GUI/Text Shader", "Standard"
            };
            var gs = AssetDatabase.LoadAssetAtPath<Object>("ProjectSettings/GraphicsSettings.asset");
            var so = new SerializedObject(gs);
            var arr = so.FindProperty("m_AlwaysIncludedShaders");
            foreach (var n in shaders)
            {
                var sh = Shader.Find(n);
                if (sh == null) continue;
                bool has = false;
                for (int i = 0; i < arr.arraySize; i++)
                    if (arr.GetArrayElementAtIndex(i).objectReferenceValue == sh) { has = true; break; }
                if (has) continue;
                arr.arraySize++;
                arr.GetArrayElementAtIndex(arr.arraySize - 1).objectReferenceValue = sh;
            }
            so.ApplyModifiedProperties();

            // ---- scene
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var go = new GameObject("Game");
            go.AddComponent<GameManager>();
            EditorSceneManager.SaveScene(scene, "Assets/Scenes/Main.unity");
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene("Assets/Scenes/Main.unity", true) };

            // ---- player settings
            PlayerSettings.companyName = "LastCombat";
            PlayerSettings.productName = "Last Combat Z";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.lastcombat.zshooter");
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("Last Combat: setup done. Open Assets/Scenes/Main.unity and press Play.");
        }
    }
}
#endif
