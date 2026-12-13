package com.mishha.scan.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.mishha.scan.Incoming
import com.mishha.scan.MainActivity
import com.mishha.scan.core.Outputs
import com.mishha.scan.core.tr
import com.mishha.scan.data.Repo
import com.mishha.scan.image.Imaging
import com.mishha.scan.data.DraftPage
import com.mishha.scan.core.Storage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun AppRoot(activity: MainActivity) {
    val nav = rememberNavController()
    val context = LocalContext.current
    val repo = remember { Repo(context.applicationContext) }
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf<String?>(null) }

    // messages
    LaunchedEffect(Snack.pending) {
        Snack.pending?.let { Snack.pending = null; Snack.host.currentSnackbarData?.dismiss(); Snack.host.showSnackbar(it) }
    }

    // files shared or opened from other apps
    LaunchedEffect(activity.incoming, activity.locked) {
        val inc = activity.incoming ?: return@LaunchedEffect
        if (activity.locked) return@LaunchedEffect
        activity.incoming = null
        when (inc) {
            is Incoming.Pdf -> {
                busy = tr("جارٍ فتح الملف…", "Opening…")
                val id = runCatching { repo.importPdf(inc.uri) }.getOrNull()
                busy = null
                if (id != null) nav.navigate("reader/$id") else Snack.show(tr("تعذّر فتح الملف", "Could not open the file"))
            }
            is Incoming.Office -> {
                val ok = runCatching { withContext(Dispatchers.IO) { OfficeSession.open(context, inc.uri) } }.isSuccess
                if (ok) nav.navigate("office") else Snack.show(tr("تعذّر فتح الملف", "Could not open the file"))
            }
            is Incoming.Images -> {
                busy = tr("جارٍ تجهيز الصور…", "Preparing images…")
                val pages = withContext(Dispatchers.IO) {
                    inc.uris.mapNotNull { u -> runCatching { Imaging.importUri(context, u, Storage.tmpDir) }.getOrNull() }
                        .map { f -> DraftPage(f, runCatching { Imaging.detect(f) }.getOrNull()) }
                }
                busy = null
                ScanSession.reset(); ScanSession.pages.addAll(pages)
                if (pages.isNotEmpty()) nav.navigate("review")
            }
        }
    }

    val back by nav.currentBackStackEntryAsState()
    val route = back?.destination?.route
    val tabs = route in setOf("home", "tools", "settings")

    Scaffold(
        snackbarHost = { SnackbarHost(Snack.host) },
        bottomBar = { if (tabs) BottomBar(nav, route) },
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0)
    ) { pad ->
        Box(Modifier.padding(pad).fillMaxSize()) {
            NavGraph(nav, repo)
        }
    }

    busy?.let { BusyDialog(it) }
    if (activity.locked) LockScreen(activity)
}

@Composable
private fun NavGraph(nav: NavHostController, repo: Repo) {
    val idArg = listOf(navArgument("id") { type = NavType.LongType })
    NavHost(nav, startDestination = "home") {
        composable("home") { HomeScreen(nav, repo) }
        composable("tools") { ToolsScreen(nav) }
        composable("settings") { SettingsScreen(nav) }
        composable("camera/{mode}") { CameraScreen(nav, it.arguments?.getString("mode") ?: "doc", repo) }
        composable("review") { ReviewScreen(nav, repo) }
        composable("crop/{index}", listOf(navArgument("index") { type = NavType.IntType })) { CropScreen(nav, it.arguments!!.getInt("index")) }
        composable("pagecrop/{id}", idArg) { PageCropScreen(nav, repo, it.arguments!!.getLong("id")) }
        composable("doc/{id}", idArg) { DocumentScreen(nav, repo, it.arguments!!.getLong("id")) }
        composable("reader/{id}", idArg) { ReaderScreen(nav, repo, it.arguments!!.getLong("id")) }
        composable("edit/{id}", idArg) { EditorScreen(nav, repo, it.arguments!!.getLong("id")) }
        composable("tool/{key}") { ToolScreen(nav, repo, it.arguments?.getString("key") ?: "") }
        composable("signatures") { SignaturesScreen(nav) }
        composable("office") { OfficeScreen(nav) }
        composable("pro") { ProScreen(nav) }
        composable("codes") { CodesScreen(nav, repo) }
    }
}

@Composable
private fun BottomBar(nav: NavHostController, route: String?) {
    Box {
        NavigationBar(containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 0.dp) {
            Item(nav, route, "home", Icons.Filled.Description, Icons.Outlined.Description, tr("مستنداتي", "Documents"))
            Item(nav, route, "tools", Icons.Filled.GridView, Icons.Outlined.GridView, tr("الأدوات", "Tools"))
            Spacer(Modifier.weight(1f))
            NavigationBarItem(selected = false, onClick = { nav.navigate("camera/qr") },
                icon = { Icon(Icons.Outlined.QrCodeScanner, null) }, label = { Text(tr("QR", "QR"), style = MaterialTheme.typography.labelSmall) })
            Item(nav, route, "settings", Icons.Filled.Settings, Icons.Outlined.Settings, tr("الإعدادات", "Settings"))
        }
        // the scan button sits in the middle of the bar
        FloatingActionButton(
            onClick = { ScanSession.reset(); nav.navigate("camera/doc") },
            modifier = Modifier.align(Alignment.TopCenter).offset(y = (-18).dp).size(64.dp),
            shape = RoundedCornerShape(22.dp),
            containerColor = Brand.Teal, contentColor = Brand.Navy
        ) { Icon(Icons.Filled.DocumentScanner, tr("مسح", "Scan"), Modifier.size(30.dp)) }
    }
}

@Composable
private fun RowScope.Item(nav: NavHostController, route: String?, target: String, on: ImageVector, off: ImageVector, label: String) {
    NavigationBarItem(
        selected = route == target,
        onClick = { if (route != target) nav.navigate(target) { popUpTo("home") { saveState = true }; launchSingleTop = true; restoreState = true } },
        icon = { Icon(if (route == target) on else off, null) },
        label = { Text(label, style = MaterialTheme.typography.labelSmall) },
        colors = NavigationBarItemDefaults.colors(indicatorColor = MaterialTheme.colorScheme.secondaryContainer)
    )
}

@Composable
private fun LockScreen(activity: MainActivity) {
    LaunchedEffect(Unit) { activity.authenticate() }
    Box(Modifier.fillMaxSize().background(Brand.Navy), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(32.dp)) {
            LogoTile(96)
            Spacer(Modifier.height(24.dp))
            Text(tr("مسحة مقفلة", "Mishha is locked"), style = MaterialTheme.typography.headlineSmall, color = androidx.compose.ui.graphics.Color.White)
            Spacer(Modifier.height(8.dp))
            Text(tr("افتحها بالبصمة أو رمز القفل", "Unlock with your fingerprint or screen lock"), color = Brand.Muted, textAlign = TextAlign.Center)
            Spacer(Modifier.height(28.dp))
            Button({ activity.authenticate() }, colors = ButtonDefaults.buttonColors(containerColor = Brand.Teal, contentColor = Brand.Navy),
                shape = RoundedCornerShape(16.dp), modifier = Modifier.height(52.dp)) {
                Icon(Icons.Default.Fingerprint, null); Spacer(Modifier.width(8.dp)); Text(tr("فتح", "Unlock"))
            }
        }
    }
}
