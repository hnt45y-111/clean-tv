package com.dudu.browser

import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSession.PromptDelegate
import org.mozilla.geckoview.GeckoSession.PromptDelegate.AlertPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.AuthPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.BeforeUnloadPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ButtonPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ChoicePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ColorPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.DateTimePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.FilePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.PopupPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.PromptResponse
import org.mozilla.geckoview.GeckoSession.PromptDelegate.RepostConfirmPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.SharePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.TextPrompt

/** Routes page dialogs (alert, select lists, logins, file pickers...) to Compose. */
class Prompts(private val tab: Tab) : PromptDelegate {

    private fun ask(kind: String, title: String?, message: String?, p: PromptDelegate.BasePrompt, def: String = ""): GeckoResult<PromptResponse> {
        val r = GeckoResult<PromptResponse>()
        if (Tabs.current !== tab && kind != "file") {
            r.complete(p.dismiss())
            return r
        }
        Ui.prompt = PromptReq(kind, title.orEmpty(), message.orEmpty(), p, r, def)
        return r
    }

    override fun onAlertPrompt(session: GeckoSession, prompt: AlertPrompt) = ask("alert", prompt.title, prompt.message, prompt)
    override fun onButtonPrompt(session: GeckoSession, prompt: ButtonPrompt) = ask("confirm", prompt.title, prompt.message, prompt)
    override fun onTextPrompt(session: GeckoSession, prompt: TextPrompt) = ask("text", prompt.title, prompt.message, prompt, prompt.defaultValue ?: "")
    override fun onAuthPrompt(session: GeckoSession, prompt: AuthPrompt) = ask("auth", prompt.title, prompt.message, prompt, prompt.authOptions.username ?: "")
    override fun onChoicePrompt(session: GeckoSession, prompt: ChoicePrompt) = ask("choice", prompt.title, prompt.message, prompt)
    override fun onFilePrompt(session: GeckoSession, prompt: FilePrompt): GeckoResult<PromptResponse> {
        val r = GeckoResult<PromptResponse>()
        val req = PromptReq("file", prompt.title.orEmpty(), "", prompt, r)
        val picker = Ui.pickFile
        if (picker == null) r.complete(prompt.dismiss()) else picker(req)
        return r
    }

    override fun onDateTimePrompt(session: GeckoSession, prompt: DateTimePrompt): GeckoResult<PromptResponse> {
        val hint = when (prompt.type) {
            DateTimePrompt.Type.DATE -> "yyyy-mm-dd"
            DateTimePrompt.Type.MONTH -> "yyyy-mm"
            DateTimePrompt.Type.WEEK -> "yyyy-Www"
            DateTimePrompt.Type.TIME -> "hh:mm"
            else -> "yyyy-mm-ddThh:mm"
        }
        return ask("date", prompt.title, hint, prompt, prompt.defaultValue ?: "")
    }

    override fun onColorPrompt(session: GeckoSession, prompt: ColorPrompt) = ask("color", prompt.title, "#rrggbb", prompt, prompt.defaultValue ?: "#000000")

    override fun onBeforeUnloadPrompt(session: GeckoSession, prompt: BeforeUnloadPrompt): GeckoResult<PromptResponse> =
        GeckoResult.fromValue(prompt.confirm(AllowOrDeny.ALLOW))

    override fun onRepostConfirmPrompt(session: GeckoSession, prompt: RepostConfirmPrompt): GeckoResult<PromptResponse> =
        GeckoResult.fromValue(prompt.confirm(AllowOrDeny.ALLOW))

    override fun onPopupPrompt(session: GeckoSession, prompt: PopupPrompt): GeckoResult<PromptResponse> =
        GeckoResult.fromValue(prompt.confirm(if (S.adLevel == 0 || S.isExempt(tab.url)) AllowOrDeny.ALLOW else AllowOrDeny.DENY))

    override fun onSharePrompt(session: GeckoSession, prompt: SharePrompt): GeckoResult<PromptResponse> =
        ask("share", prompt.title, prompt.text ?: prompt.uri ?: "", prompt, prompt.uri ?: "")

    companion object {
        fun answer(req: PromptReq, response: PromptResponse) {
            if (!req.answered) {
                req.answered = true
                req.result.complete(response)
            }
            if (Ui.prompt === req) Ui.prompt = null
        }

        fun dismiss(req: PromptReq) = answer(req, req.prompt.dismiss())
    }
}

