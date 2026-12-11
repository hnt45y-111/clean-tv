#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.Build.Reporting;

namespace LastCombat.EditorTools
{
    /// <summary>Used by CI: sets the project up, then builds a debug-signed Android APK.</summary>
    public static class BuildScript
    {
        public static void BuildAndroid()
        {
            ProjectSetup.Run();
            EditorUserBuildSettings.buildAppBundle = false;
            var opts = new BuildPlayerOptions
            {
                scenes = new[] { "Assets/Scenes/Main.unity" },
                locationPathName = "build/Android/LastCombat.apk",
                target = BuildTarget.Android,
                options = BuildOptions.None
            };
            var rep = BuildPipeline.BuildPlayer(opts);
            if (rep.summary.result != BuildResult.Succeeded) EditorApplication.Exit(1);
        }
    }
}
#endif
