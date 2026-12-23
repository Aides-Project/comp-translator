# Translator

Translator 1.1.0 requires Aides 0.8.1 or later with the v1 Apple, model, file and format host capabilities. Use the official signed catalog, join an Area and enable Translation and its view. Choose which operations to authorize. The optional Plan a translation Skill also works in English and Simplified Chinese.

## Choose an engine

Select text and choose Translate to prepare a draft, or open Translator and select passages there. Review the engine and destination before translating. The draft stays temporary. No engine runs when you open the page.

| Engine | Selection and destination |
| --- | --- |
| Apple Translation | Choose the Mac in the Area binding. Allow language checks and translation, and grant download access only if needed. |
| Local AI Model | Choose an available local workspace model. Review the selected text, glossary and budget before approval. |
| Cloud AI Model | Choose an eligible API model. Review which provider will receive the selected text and matching terms and may charge for this request. |

### Apple Translation

Enter distinct language codes, for example en and zh-Hans. Check the language pair on the selected Mac. A check sends only the two codes. When packs are missing, choose Download language packs, review the request and complete any system prompt on that Mac. The download requires network access. After cancellation or an interruption, check the pair again before deciding whether another download is needed.

Translate only once the packs are installed. The selected Mac receives the chosen passages as one block of up to 32 segments and 12 KiB including separators. The result is a single editable translation. Glossary, tone and token controls apply to AI models only. An offline, locked, unsupported or unavailable target stops the request. Restore access and check again. Translator never changes engines or sends the text to a cloud model after failure.

In Chat, explicitly request Apple Translation, specify both languages and share only the excerpt intended for Chat. The Skill can use authorized read operations on the selected Mac. A cloud chat can expose messages and permitted results to its provider. For text you want to keep out of Chat, use the view directly. Language downloads and AI model requests always require the view.

## Translate a selection with an AI model

Enter two lines and choose the second. Try “Welcome {{user}}” with Welcome → 欢迎, source en, target zh-Hans and formal tone. Choose your own available model. Check the destination, selection, matching terms and output limit in the review. Correct an automatically detected source with an explicit language code before a new request. Compare the result with the original before copying it. Check names, placeholders, numbers and code carefully.

The request uses the workspace model connection. No provider credentials belong in this package. A cloud request can send selected passages and matching terms to the chosen provider and may incur charges. Stop if access is denied or the chosen model is unavailable. Never rely on a different destination as a fallback. Choose a smaller selection if the budget is too low. A cancelled or uncertain call may have used tokens. Check the host receipt before trying again.

No Widget, automatic calls, scripts, datasets or translation history. Copy reviewed text before leaving. Aides controls approval, usage and receipts. External provider retention follows the selected connection. No dataset migration is needed. Keep Translator 1.0.0 on Aides 0.8.0. After an upgrade, review the Area grants. The new Apple source needs explicit authorization. To stop using it, remove its operations and keep the model and file grants you need. Remove the Area binding to revoke access. Rebind explicitly after reinstalling.

## Translate a file

For documents, grant the Translation connector read access to an external file or list and read access to a source folder. Authorize create access to an output folder to export. A pasted selection needs no file access. File permission alone never authorizes model use.

Browse the selection and show segments in a UTF-8 TXT, DOCX or copyable PDF. Choose individual lines, Word paragraphs or table cells, or specify PDF pages and select lines on those pages. Image-only pages need a separate authorized transcription. Compare the two columns, correct accepted translations and retry failed items. Export the reviewed text as a new TXT or DOCX copy after checking the destination, name and receipt. The copy is a reading draft. Original page layout, styling and embedded objects are omitted. For AI translation PDF passages retain page labels. Apple Translation combines the selected passages.

Leave the original untouched. Choose a new file name if one exists. If the source changes, reopen it and select passages again. When a write is uncertain, inspect the destination and receipt before another attempt. Uninstalling the component leaves originals and exported copies in their folders. No access to Documents, PDF or any other component is needed.

## 使用方法

在领域中启用翻译服务和翻译页面。从选文菜单打开翻译只会预填选段。请在页面中选择 Apple 翻译、本地 AI 模型或云端 AI 模型。切换引擎需要用户主动选择。

使用 Apple 翻译前，在领域设置中选择目标 Mac，授权检查语言对和翻译。填写两个不同的语言代码，例如 en 和 zh-Hans。检查语言对时只发送这两个代码。缺少语言包时，单独授权下载操作，批准下载后在目标 Mac 上完成系统提示。若取消、断网或中断，请先重新检查语言对。目标 Mac 离线、锁屏或不支持该语言对时会停止处理，不会转交云端模型。

安装语言包后可提交选段，最多 32 段，含换行合计不超过 12 KiB。Apple 翻译将选段合并为一份可编辑的译文。若在聊天中明确要求 Apple 翻译，请指定语言对，只提供适合在聊天中分享的选段。云端聊天服务商可能收到聊天消息和获准的结果。如需避免将原文发到聊天中，请直接使用翻译页面。

使用 AI 模型时，粘贴文本后选段，例如选择“欢迎 {{user}}”，填写术语“欢迎”对应“Welcome”，源语言 zh-Hans、目标语言 en。自动识别有误时可改填语言代码。指定可用模型，核对所选内容、匹配术语、发送位置和用量上限后再批准。

云端请求可能收费。无权限、模型不可用或用量超限时请停止。取消或结果未知时请先检查回执。离开前复制已校对的译文，组件本身不保留历史。

处理文档时，在领域中授权读取原件。浏览目录还需列出文件的权限，导出副本需另外授权输出目录的新建权限。打开 UTF-8 纯文本、DOCX 或允许复制的 PDF，选择行、段落、单元格或指定页中的文本。逐段核对，修订译文，只重试失败段。导出为新的 TXT 或 DOCX 文件。AI 模型的 PDF 译稿保留页码标记，原版式不会保留。若原件已变化，请重新打开并选择。重名时请换名，写入结果未知时先查回执和输出目录。卸载后原件与已导出的副本仍保留。

## Development

Use Node.js 24.12 or later and set AIDES_COMPONENT_CLI to the absolute path of cli/index.mts in a reviewed checkout of Aides-Project/components supporting the Apple v1 routes from 0.8.1. Run these checks from a clean checkout with an empty dist directory.

Before release, confirm that both reusable workflows share a reviewed revision with the same minimum host version.

~~~sh
for command in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$command" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Test the verified archive only in an isolated development workspace. Preview both languages and error states without network requests. Verify that removing a binding invalidates outstanding approvals. Production installations use the official signed catalog. Publishing requires separate authorization.

## Isolated selection test

With AIDES_DEBUG_SERVER set to the absolute path of a compatible macOS debug AidesServer beside AidesOffice and AidesFormatRunner, run the following test. It creates a temporary workspace on loopback, grants access only to temporary synthetic fixtures, installs the verified ZIP and uses the offline translation-fixture mock. The mock substitutes glossary entries to test alignment and routing. A second paired client answers Apple bridge requests with synthetic language pack states and responses. This exercises the actual server authorization, review, cancellation and revocation paths without starting Apple Translation. Verify language availability, system prompts, device selection, translation quality and cancellation separately on authorized Macs. It neither downloads model weights nor connects to a hosted model.

~~~sh
node integration/isolated.mjs dist/translator-1.1.0.zip
~~~

Lines use zero-based IDs. Blank lines count but cannot be translated. Choose up to 32 passages totalling 12 KiB UTF-8. An unaligned or changed protected token leaves that translation blank. Keep the accepted results and correct the glossary or source setting before retrying only failed passages under a new approval.

The output budget is 128–4096 tokens per translation. A local policy review may run separately. Missing provider counts are marked as incomplete. They do not establish that the request was free. A failed or denied request never authorizes a different model. Reopen the view after re-enabling an Area and review any pending request from scratch.

The integration test also checks model and file permissions independently across separate Areas, peer approval with one-time pickup by the initiator, request accounting, a rejected approval, a token cutoff, stale file handles, conflicting output names, and file retention after removal. It runs separately from offline tests so CI never starts the server.

To test changes of permission, the runner creates an earlier text-only fixture. A broken replacement must preserve it. A successful upgrade must retire the old grants. A local Debug downgrade cannot reactivate them. These checks exercise local archive handling only. The official updater has separate signed release and version checks.

Native translation controls read ui.translator.* messages from the localized catalog. Keep these labels in that namespace. The isolated test compares both dictionaries to the live catalog and checks that disabling and reopening an Area invalidates cached labels.
