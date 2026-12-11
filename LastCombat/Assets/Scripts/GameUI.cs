using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace LastCombat
{
    /// <summary>Whole UI built from code (uGUI) so no prefabs or scenes are needed. Portrait 1080x1920 reference.</summary>
    public class GameUI : MonoBehaviour
    {
        GameManager gm;
        Canvas canvas;
        GameObject hud, menu, result;
        Text levelT, coinsT, squadT, toastT, menuLevelT, menuCoinsT, resultTitle, resultInfo, bossT;
        RectTransform progFill, bossFill;
        GameObject bossBar;
        Image flashImg;
        float toastTime, flashA;
        readonly Text[] upLabels = new Text[4];
        static readonly string[] UpKeys = { "squad", "damage", "rate", "income" };
        static readonly string[] UpNames = { "START SQUAD", "DAMAGE", "FIRE RATE", "COIN BONUS" };
        static readonly string[] UpDesc = { "+1 soldier at start", "+10% damage", "+6% fire speed", "+10% coins" };
        Button nextBtn;
        Text nextBtnText;

        public void Init(GameManager g)
        {
            gm = g;

            if (FindObjectOfType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem");
                es.transform.SetParent(transform, false);
                es.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
                es.AddComponent<UnityEngine.InputSystem.UI.InputSystemUIInputModule>();
#else
                es.AddComponent<StandaloneInputModule>();
#endif
            }

            var cgo = new GameObject("Canvas");
            cgo.transform.SetParent(transform, false);
            canvas = cgo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var sc = cgo.AddComponent<CanvasScaler>();
            sc.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            sc.referenceResolution = new Vector2(1080, 1920);
            sc.matchWidthOrHeight = 0.5f;
            cgo.AddComponent<GraphicRaycaster>();

            BuildHud(cgo.transform);
            BuildMenu(cgo.transform);
            BuildResult(cgo.transform);

            var f = Panel(cgo.transform, "Flash", 0, 0, 1, 1, new Color(1, 1, 1, 0));
            flashImg = f.GetComponent<Image>();
            flashImg.raycastTarget = false;
        }

        // ------------------------------------------------------------ builders
        static RectTransform Box(Transform parent, string name, float x0, float y0, float x1, float y1)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var r = go.GetComponent<RectTransform>();
            r.anchorMin = new Vector2(x0, y0); r.anchorMax = new Vector2(x1, y1);
            r.offsetMin = Vector2.zero; r.offsetMax = Vector2.zero;
            return r;
        }

        static GameObject Panel(Transform parent, string name, float x0, float y0, float x1, float y1, Color c)
        {
            var r = Box(parent, name, x0, y0, x1, y1);
            var img = r.gameObject.AddComponent<Image>();
            img.color = c;
            return r.gameObject;
        }

        static Text Label(Transform parent, string name, float x0, float y0, float x1, float y1, string s, int size, TextAnchor a, Color c)
        {
            var r = Box(parent, name, x0, y0, x1, y1);
            var t = r.gameObject.AddComponent<Text>();
            t.font = Util.GetFont();
            t.text = s; t.fontSize = size; t.alignment = a; t.color = c;
            t.fontStyle = FontStyle.Bold;
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            t.raycastTarget = false;
            var o = r.gameObject.AddComponent<Outline>();
            o.effectColor = new Color(0, 0, 0, 0.85f);
            o.effectDistance = new Vector2(3, -3);
            return t;
        }

        static Button Btn(Transform parent, string name, float x0, float y0, float x1, float y1, string s, int size, Color col, out Text label)
        {
            var go = Panel(parent, name, x0, y0, x1, y1, col);
            var b = go.AddComponent<Button>();
            b.targetGraphic = go.GetComponent<Image>();
            label = Label(go.transform, "t", 0, 0, 1, 1, s, size, TextAnchor.MiddleCenter, Color.white);
            return b;
        }

        void BuildHud(Transform c)
        {
            hud = new GameObject("HUD", typeof(RectTransform));
            hud.transform.SetParent(c, false);
            var hr = hud.GetComponent<RectTransform>();
            hr.anchorMin = Vector2.zero; hr.anchorMax = Vector2.one; hr.offsetMin = hr.offsetMax = Vector2.zero;

            levelT = Label(hud.transform, "Level", 0.04f, 0.935f, 0.55f, 0.985f, "", 54, TextAnchor.MiddleLeft, Color.white);
            coinsT = Label(hud.transform, "Coins", 0.55f, 0.935f, 0.96f, 0.985f, "", 54, TextAnchor.MiddleRight, new Color(1f, 0.85f, 0.25f));

            Panel(hud.transform, "ProgBg", 0.08f, 0.915f, 0.92f, 0.927f, new Color(0, 0, 0, 0.55f));
            var fill = Panel(hud.transform, "ProgFill", 0.08f, 0.915f, 0.92f, 0.927f, new Color(0.3f, 0.85f, 1f, 1f));
            progFill = fill.GetComponent<RectTransform>();

            bossBar = new GameObject("Boss", typeof(RectTransform));
            bossBar.transform.SetParent(hud.transform, false);
            var br = bossBar.GetComponent<RectTransform>();
            br.anchorMin = Vector2.zero; br.anchorMax = Vector2.one; br.offsetMin = br.offsetMax = Vector2.zero;
            Panel(bossBar.transform, "BossBg", 0.15f, 0.88f, 0.85f, 0.9f, new Color(0, 0, 0, 0.6f));
            bossFill = Panel(bossBar.transform, "BossFill", 0.15f, 0.88f, 0.85f, 0.9f, new Color(1f, 0.15f, 0.1f, 1f)).GetComponent<RectTransform>();
            bossT = Label(bossBar.transform, "BossT", 0.15f, 0.9f, 0.85f, 0.925f, "BOSS", 38, TextAnchor.MiddleCenter, new Color(1f, 0.5f, 0.4f));

            squadT = Label(hud.transform, "Squad", 0.25f, 0.075f, 0.75f, 0.14f, "", 80, TextAnchor.MiddleCenter, new Color(0.5f, 0.85f, 1f));
            toastT = Label(hud.transform, "Toast", 0.05f, 0.56f, 0.95f, 0.64f, "", 80, TextAnchor.MiddleCenter, Color.white);
        }

        void BuildMenu(Transform c)
        {
            menu = Panel(c, "Menu", 0, 0, 1, 1, new Color(0.02f, 0.03f, 0.06f, 0.72f));
            Label(menu.transform, "Title", 0.05f, 0.80f, 0.95f, 0.92f, "LAST COMBAT", 130, TextAnchor.MiddleCenter, new Color(0.35f, 0.75f, 1f));
            Label(menu.transform, "Sub", 0.05f, 0.76f, 0.95f, 0.81f, "Z  S H O O T E R", 52, TextAnchor.MiddleCenter, new Color(1f, 0.8f, 0.3f));
            menuLevelT = Label(menu.transform, "Lvl", 0.05f, 0.66f, 0.95f, 0.72f, "", 64, TextAnchor.MiddleCenter, Color.white);
            menuCoinsT = Label(menu.transform, "MCoins", 0.05f, 0.60f, 0.95f, 0.66f, "", 54, TextAnchor.MiddleCenter, new Color(1f, 0.85f, 0.25f));

            for (int i = 0; i < 4; i++)
            {
                int idx = i;
                float y1 = 0.585f - i * 0.085f;
                Text lbl;
                var b = Btn(menu.transform, "Up" + i, 0.08f, y1 - 0.072f, 0.92f, y1, "", 40, new Color(0.12f, 0.2f, 0.4f, 0.95f), out lbl);
                lbl.alignment = TextAnchor.MiddleCenter;
                upLabels[i] = lbl;
                b.onClick.AddListener(() => BuyUpgrade(idx));
            }

            Text pl;
            var play = Btn(menu.transform, "Play", 0.2f, 0.12f, 0.8f, 0.22f, "PLAY", 90, new Color(0.1f, 0.75f, 0.3f, 1f), out pl);
            play.onClick.AddListener(() => { menu.SetActive(false); gm.StartLevel(); });
        }

        void BuildResult(Transform c)
        {
            result = Panel(c, "Result", 0, 0, 1, 1, new Color(0, 0, 0, 0.65f));
            resultTitle = Label(result.transform, "RT", 0.05f, 0.6f, 0.95f, 0.72f, "", 120, TextAnchor.MiddleCenter, Color.white);
            resultInfo = Label(result.transform, "RI", 0.05f, 0.45f, 0.95f, 0.58f, "", 56, TextAnchor.MiddleCenter, new Color(1f, 0.9f, 0.4f));
            nextBtn = Btn(result.transform, "Next", 0.2f, 0.30f, 0.8f, 0.40f, "NEXT", 80, new Color(0.1f, 0.75f, 0.3f, 1f), out nextBtnText);
            nextBtn.onClick.AddListener(OnNext);
            Text ml;
            var menuB = Btn(result.transform, "ToMenu", 0.25f, 0.18f, 0.75f, 0.26f, "UPGRADES", 56, new Color(0.15f, 0.25f, 0.5f, 1f), out ml);
            menuB.onClick.AddListener(() => { result.SetActive(false); gm.ShowMenu(); });
        }

        // ------------------------------------------------------------ actions
        bool lastWin;
        void OnNext()
        {
            result.SetActive(false);
            if (lastWin) gm.NextLevel(); else gm.Retry();
            hud.SetActive(true);
        }

        void BuyUpgrade(int i)
        {
            string k = UpKeys[i];
            int lvl = Save.Up(k);
            if (lvl >= Save.MaxUp) return;
            int cost = Save.Cost(k);
            if (Save.Coins < cost) { Toast("NOT ENOUGH COINS", new Color(1, 0.4f, 0.3f)); return; }
            Save.Coins -= cost;
            Save.SetUp(k, lvl + 1);
            Sfx.Play("pick", 0.8f);
            if (k == "squad") gm.Squad.ResetSquad(3 + Save.Up("squad"));
            RefreshMenu();
        }

        void RefreshMenu()
        {
            menuLevelT.text = "LEVEL " + gm.Level + "  -  " + Themes.Get((gm.Level - 1) / 5).name + (gm.Level % 5 == 0 ? "  (BOSS)" : "");
            menuCoinsT.text = "COINS  " + Save.Coins;
            for (int i = 0; i < 4; i++)
            {
                int lvl = Save.Up(UpKeys[i]);
                upLabels[i].text = UpNames[i] + "  Lv " + lvl + "   <size=30>" + UpDesc[i] + "</size>\n" +
                                   (lvl >= Save.MaxUp ? "MAX" : "Cost " + Save.Cost(UpKeys[i]));
                upLabels[i].supportRichText = true;
            }
        }

        // ------------------------------------------------------------ public API
        public void ShowMenu()
        {
            hud.SetActive(false); result.SetActive(false); menu.SetActive(true);
            RefreshMenu();
        }

        public void ShowHud(LevelDef d, string themeName)
        {
            menu.SetActive(false); result.SetActive(false); hud.SetActive(true);
            levelT.text = d.title + "  " + themeName;
            bossBar.SetActive(false);
        }

        public void ShowResult(bool win, int coins, int kills)
        {
            lastWin = win;
            result.SetActive(true);
            resultTitle.text = win ? "VICTORY" : "DEFEATED";
            resultTitle.color = win ? new Color(0.4f, 1f, 0.5f) : new Color(1f, 0.35f, 0.3f);
            resultInfo.text = "Kills  " + kills + "\n+" + coins + " coins";
            nextBtnText.text = win ? "NEXT LEVEL" : "RETRY";
        }

        public void Toast(string s, Color c)
        {
            toastT.text = s; toastT.color = c; toastTime = 1.4f;
        }

        public void Flash() { flashA = 0.9f; }

        // ------------------------------------------------------------ per-frame
        void Update()
        {
            if (flashA > 0f)
            {
                flashA = Mathf.MoveTowards(flashA, 0f, Time.deltaTime * 1.8f);
                flashImg.color = new Color(1f, 1f, 1f, flashA);
            }
            if (toastTime > 0f)
            {
                toastTime -= Time.deltaTime;
                var c = toastT.color; c.a = Mathf.Clamp01(toastTime * 2.5f); toastT.color = c;
                toastT.transform.localScale = Vector3.one * (1f + Mathf.Clamp01(toastTime - 1.1f) * 1.2f);
            }
            if (gm == null || !hud.activeSelf) return;

            var b = gm.Battle;
            coinsT.text = "COINS  " + (Save.Coins + Mathf.RoundToInt(b.RunCoins));
            squadT.text = "x" + gm.Squad.count + (gm.Squad.shield > 0f ? "  SHIELD" : "");
            progFill.anchorMax = new Vector2(Mathf.Lerp(0.08f, 0.92f, b.Progress), progFill.anchorMax.y);

            bool showBoss = b.Boss != null && !b.Boss.dead;
            if (bossBar.activeSelf != showBoss) bossBar.SetActive(showBoss);
            if (showBoss)
            {
                float f = Mathf.Clamp01(b.Boss.hp / b.Boss.maxHp);
                bossFill.anchorMax = new Vector2(Mathf.Lerp(0.15f, 0.85f, f), bossFill.anchorMax.y);
                bossT.text = "BOSS  " + Mathf.CeilToInt(b.Boss.hp);
            }
        }
    }
}
