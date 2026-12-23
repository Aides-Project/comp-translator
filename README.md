# Translator

Use Translator in Aides 0.8.0 or later with the native translation form and host model, file and format capabilities v1. In a disposable workspace install the inspected package, join an Area and enable Translation, the Translator view and the optional Plan a translation Skill. The Skill can guide a Chat in English or Chinese. Only the view can request a model call.

## Translate a selection

Enter two lines and choose the second. Try “Welcome {{user}}” with Welcome → 欢迎, source en, target zh-Hans and formal tone. Choose your own available model. Check the destination, selection, matching terms and output limit in the review. Correct an automatically detected source with an explicit language code before a new request. Compare the result with the original before copying it. Check names, placeholders, numbers and code carefully.

The request uses the workspace model connection. No provider credentials belong in this package. A cloud request can send selected passages and matching terms to the chosen provider and may incur charges. Stop if access is denied or the chosen model is unavailable. Never rely on a different destination as a fallback. Choose a smaller selection if the budget is too low. A cancelled or uncertain call may have used tokens. Check the host receipt before trying again.

No Widget, automatic calls, scripts, datasets or translation history. Copy reviewed text before leaving. Aides controls approval, usage and receipts. External provider retention follows the selected connection. This initial version has no storage migration. Remove the Area binding to revoke access. Rebind explicitly after reinstalling.

## Translate a file

For documents, grant the Translation connector read access to an external file or list and read access to a source folder. Authorize create access to an output folder to export. A pasted selection needs no file access. File permission alone never authorizes model use.

Browse the selection and show segments in a UTF-8 TXT, DOCX or copyable PDF. Choose individual lines, Word paragraphs or table cells, or specify PDF pages and select lines on those pages. Image-only pages need a separate authorized transcription. Compare the two columns, correct accepted translations and retry failed items. Export the reviewed text as a new TXT or DOCX copy after checking the destination, name and receipt. The copy is a reading draft. Original page layout, styling and embedded objects are omitted. PDF passages retain page labels.

Leave the original untouched. Choose a new file name if one exists. If the source changes, reopen it and select passages again. When a write is uncertain, inspect the destination and receipt before another attempt. Uninstalling the component leaves originals and exported copies in their folders. No access to Documents, PDF or any other component is needed.

## 使用方法

在领域中启用翻译服务和翻译页面。聊天技能可协助确定语言、语气和术语，不会代为调用模型。粘贴文本后选段，例如选择“欢迎 {{user}}”，填写术语“欢迎”对应“Welcome”，源语言 zh-Hans、目标语言 en。自动识别有误时可改填语言代码。指定可用模型，核对所选内容、匹配术语、发送位置和用量上限后再批准。

云端请求可能收费。无权限、模型不可用或用量超限时请停止。取消或结果未知时请先检查回执。离开前复制已校对的译文，组件本身不保留历史。

处理文档时，在领域中授权读取原件。浏览目录还需列出文件的权限，导出副本需另外授权输出目录的新建权限。打开 UTF-8 纯文本、DOCX 或允许复制的 PDF，选择行、段落、单元格或指定页中的文本。逐段核对，修订译文，只重试失败段。导出为新的 TXT 或 DOCX 文件。PDF 译稿保留页码标记，原版式不会保留。若原件已变化，请重新打开并选择。重名时请换名，写入结果未知时先查回执和输出目录。卸载后原件与已导出的副本仍保留。

## Development

Use Node.js 24.12 or later and set AIDES_COMPONENT_CLI to the absolute path of cli/index.mts in a reviewed checkout of Aides-Project/components supporting host v1 from 0.8.0. Run these checks from a clean checkout with an empty dist directory.

Before release, confirm that both reusable workflows share a reviewed revision with the same minimum host version. Older validation tools requiring 0.9.0 cannot validate this package.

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

With AIDES_DEBUG_SERVER set to the absolute path of a compatible macOS debug AidesServer beside AidesOffice and AidesFormatRunner, run the following test. It creates a temporary workspace on loopback, grants access only to temporary synthetic fixtures, installs the verified ZIP and uses the offline translation-fixture mock. The mock substitutes glossary entries. Its results test alignment and routing, not translation quality. It neither downloads model weights nor connects to a hosted model.

~~~sh
node integration/isolated.mjs dist/translator-1.0.0.zip
~~~

Lines use zero-based IDs. Blank lines count but cannot be translated. Choose up to 32 passages totalling 12 KiB UTF-8. An unaligned or changed protected token leaves that translation blank. Keep the accepted results and correct the glossary or source setting before retrying only failed passages under a new approval.

The output budget is 128–4096 tokens per translation. A local policy review may run separately. Missing provider counts are marked as incomplete. They do not establish that the request was free. A failed or denied request never authorizes a different model. Reopen the view after re-enabling an Area and review any pending request from scratch.

The integration test also checks model and file permissions independently across two Areas, an unrelated paired device, request accounting, a rejected approval, a token cutoff, stale file handles, conflicting output names, and file retention after removal. It runs separately from offline tests so CI never starts the server.

To test changes of permission, the runner creates an earlier text-only fixture. A broken replacement must preserve it. A successful upgrade must retire the old grants. A local Debug downgrade cannot reactivate them. These checks exercise local archive handling only. The official updater has separate signed release and version checks.

Native translation controls read ui.translator.* messages from the localized catalog. Keep these labels in that namespace. The isolated test compares both dictionaries to the live catalog and checks that disabling and reopening an Area invalidates cached labels.
