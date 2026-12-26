# Translator

## Overview

Translator helps you translate selected passages and compare the draft with the original. The signed catalog version, 1.0.0, uses a local or cloud AI model that you choose in Aides. The optional **Plan a translation** Skill can guide you in English or Simplified Chinese.

## Features

- Pick up to 32 passages totalling 12 KiB of UTF-8 text. Start with pasted text or select passages from a TXT, DOCX or PDF file.
- Use automatic source language detection or specify a language code. Set the tone, add glossary terms and review the output limit before you approve a model request.
- Edit the translation beside the original. Keep accepted passages and retry only failed ones after a fresh review.
- Copy the result or export a new TXT or DOCX file. Translator keeps no history, so save your edits before you leave.

## Getting started

1. Install Translator from the official signed Aides catalog. Add it to an Area and enable the **Translation** connector and **Translator** view.
2. Allow translation of selected lines. Open **Translator**, paste text and select the lines you want. Opening the view starts no model request.
3. Choose a workspace model and enter the target language code. Select **Translate selection** and check the destination, passages, matching terms and output limit before approving.
4. Compare names, numbers, placeholders and code with the source. Correct the draft and choose **Copy translation**.

## Examples

### Translate a greeting

Enter two lines and select only the second, `Welcome {{user}}`. Set the source to `en`, the target to `zh-Hans` and the tone to **Formal**. Add the glossary entry `Welcome` → `欢迎`. Check that the result keeps `{{user}}` intact. If automatic detection gets the language wrong on a later request, set the source code explicitly.

### Translate a file

Choose **Browse authorized files**, select a UTF-8 TXT, DOCX or copyable PDF, then choose **Show segments**. Select text lines, Word paragraphs or table cells. For PDFs, specify the pages and select lines from those pages. Image-only pages need a separate authorized transcription.

Review the two columns and correct the draft. Check the output folder and choose a new name before approving **Export copy**. AI translations of PDF passages keep the page labels. The exported reading copy omits the original layout, styling and embedded objects.

If the name is taken, choose a different one. Reopen a changed source and select passages again. If the write result is uncertain, inspect the destination and receipt before retrying. Uninstalling Translator leaves the original and exported copies in their folders.

### Apple Translation in the unreleased 1.1.0 build

Select text and choose **Translate** to prepare a temporary draft, or open Translator and select passages there. Choose **Apple Translation**, **Local AI Model** or **Cloud AI Model**. To use Apple Translation, select a Mac in the Area settings and authorize language checks and translation. Grant download access separately if needed.

Enter distinct language codes, for example en and zh-Hans. Check the language pair on the selected Mac. A check sends only the two codes. When packs are missing, choose Download language packs, review the request and complete any system prompt on that Mac. The download requires network access. After cancellation or an interruption, check the pair again before deciding whether another download is needed.

Translate only once the packs are installed. The selected Mac receives the chosen passages as one block of up to 32 segments and 12 KiB including separators. The result is a single editable translation. Glossary, tone and token controls apply to AI models only. An offline, locked, unsupported or unavailable target stops the request. Restore access and check again. Translator never changes engines or sends the text to a cloud model after failure.

In Chat, explicitly request Apple Translation, specify both languages and share only the excerpt intended for Chat. The Skill can use authorized read operations on the selected Mac. A cloud chat can expose messages and permitted results to its provider. For text you want to keep out of Chat, use the view directly. Language downloads and AI model requests always require the view.

### Chat cards in the unreleased 1.2.0 build

Ask “Use Apple Translation on my selected Mac to translate ‘Platform 7’ from en to zh-Hans.” The language check shows the engine, language pair and pack status. If a download is needed, open Translator to review it separately. For an unsupported pair, stop and choose supported languages.

Compare the translated passage on the second card with the selection in your original message. A partial preview may omit text. The cards show authorized Apple results for a limited time on the requesting device. Opening the same Translator view requires its own grant. Viewing a card never downloads packs, runs a model or restores the original in the form. If the card expires or access changes, review permissions and the intended excerpt before making a new request.

### 使用方法

已上架的 1.0.0 支持本地和云端 AI 模型。在领域中启用翻译服务和翻译页面，聊天技能可协助准备翻译，调用模型需在页面中操作。

使用 AI 模型时，粘贴文本后选段，例如选择“欢迎 {{user}}”，填写术语“欢迎”对应“Welcome”，源语言 zh-Hans、目标语言 en。自动识别有误时可改填语言代码。指定可用模型，核对所选内容、匹配术语、发送位置和用量上限后再批准。

云端请求可能收费。无权限、模型不可用或用量超限时请停止。取消或结果未知时请先检查回执。离开前复制已校对的译文，组件本身不保留历史。

处理文档时，在领域中授权读取原件。浏览目录还需列出文件的权限，导出副本需另外授权输出目录的新建权限。打开 UTF-8 纯文本、DOCX 或允许复制的 PDF，选择行、段落、单元格或指定页中的文本。逐段核对，修订译文，只重试失败段。导出为新的 TXT 或 DOCX 文件。AI 模型的 PDF 译稿保留页码标记，原版式不会保留。若原件已变化，请重新打开并选择。重名时请换名，写入结果未知时先查回执和输出目录。卸载后原件与已导出的副本仍保留。

开发中的 1.1.0 增加了 Apple 翻译。从选文菜单打开翻译只会预填选段。请在页面中选择 Apple 翻译、本地 AI 模型或云端 AI 模型。切换引擎需要用户主动选择。

使用 Apple 翻译前，在领域设置中选择目标 Mac，授权检查语言对和翻译。填写两个不同的语言代码，例如 en 和 zh-Hans。检查语言对时只发送这两个代码。缺少语言包时，单独授权下载操作，批准下载后在目标 Mac 上完成系统提示。若取消、断网或中断，请先重新检查语言对。目标 Mac 离线、锁屏或不支持该语言对时会停止处理，不会转交云端模型。

安装语言包后可提交选段，最多 32 段，含换行合计不超过 12 KiB。Apple 翻译将选段合并为一份可编辑的译文。若在聊天中明确要求 Apple 翻译，请指定语言对，只提供适合在聊天中分享的选段。云端聊天服务商可能收到聊天消息和获准的结果。如需避免将原文发到聊天中，请直接使用翻译页面。

开发中的 1.2.0 增加了聊天卡片。例如，可以问“请在所选 Mac 上用 Apple 翻译把 Platform 7 从 en 译成 zh-Hans”。先核对引擎、语言对及语言包状态。缺少语言包时需在翻译页面另行批准下载，不支持时请停止。翻译完成后，请对照聊天中给出的原文检查选段译文，部分预览可能省略内容。卡片仅在发起设备上限时显示。页面权限独立核验，打开卡片不会下载、重试或切换模型。过期或撤权后，请重新核对授权和选段。

## Requirements

- Translator 1.0.0 requires Aides 0.8.0 or later with the native translation form and v1 model, file and format capabilities. Enable an eligible local model or API model in the workspace. Translator uses that connection and needs no separate account.
- The unreleased 1.1.0 build requires Aides 0.8.1 or later with the v1 Apple capability. Apple Translation needs a compatible, available Mac with the language packs installed. Stay on 1.0.0 if you use Aides 0.8.0.
- The unreleased 1.2.0 build also needs Aides 0.8.3 or later with chatSummary v1. It adds no operations or grants.

## Permissions

- **Model access.** Only the view can start an AI translation. The chosen model receives selected passages and matching glossary terms after approval. A cloud provider may charge for the request and apply its own retention policy. Aides manages approvals, usage and receipts. If access is denied or the model is unavailable, stop. Reduce the selection if it exceeds the budget. A cancelled or uncertain request may have used tokens, so check its receipt before retrying.
- **File access.** Pasting needs no file grant. Allow the Translation connector to read a selected file or list and read a source folder. To save a copy, grant create access to the output folder separately. File access does not authorize model use. Translator needs no access to Documents, PDF or other components.
- **Area access.** Remove the binding to revoke access. Bind again explicitly after reinstalling. When upgrading to 1.1.0, review your grants. The new Apple operations require separate authorization and can be removed independently of model and file access.

## Development

Use Node.js 24.12 or later and set AIDES_COMPONENT_CLI to the absolute path of cli/index.mts in a reviewed checkout of Aides-Project/components supporting the Apple v1 routes and chatSummary v1 from 0.8.3. Run these checks from a clean checkout with an empty dist directory.

Before release, confirm that both reusable workflows share a reviewed revision with the same minimum host version.

~~~sh
for command in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$command" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Test the verified archive only in an isolated development workspace. Preview both languages and error states without network requests. Verify that removing a binding invalidates outstanding approvals. Production installations use the official signed catalog. Publishing requires separate authorization.

### Isolated selection test

With AIDES_DEBUG_SERVER set to the absolute path of a compatible macOS debug AidesServer beside AidesOffice and AidesFormatRunner, run the following test. It creates a temporary workspace on loopback, grants access only to temporary synthetic fixtures, installs the verified ZIP and uses the offline translation-fixture mock. The mock substitutes glossary entries to test alignment and routing. A second paired client answers Apple bridge requests with synthetic language pack states and responses. This exercises the actual server authorization, review, cancellation and revocation paths without starting Apple Translation. Verify language availability, system prompts, device selection, translation quality and cancellation separately on authorized Macs. It neither downloads model weights nor connects to a hosted model.

~~~sh
node integration/isolated.mjs dist/translator-1.2.0.zip
~~~

Lines use zero-based IDs. Blank lines count but cannot be translated. Choose up to 32 passages totalling 12 KiB UTF-8. An unaligned or changed protected token leaves that translation blank. Keep the accepted results and correct the glossary or source setting before retrying only failed passages under a new approval.

The output budget is 128–4096 tokens per translation. A local policy review may run separately. Missing provider counts are marked as incomplete. They do not establish that the request was free. A failed or denied request never authorizes a different model. Reopen the view after re-enabling an Area and review any pending request from scratch.

The integration test also checks model and file permissions independently across separate Areas, peer approval with one-time pickup by the initiator, request accounting, a rejected approval, a token cutoff, stale file handles, conflicting output names, and file retention after removal. It runs separately from offline tests so CI never starts the server.

To test changes of permission, the runner creates an earlier text-only fixture. A broken replacement must preserve it. A successful upgrade must retire the old grants. A local Debug downgrade cannot reactivate them. These checks exercise local archive handling only. The official updater has separate signed release and version checks.

Native translation controls read ui.translator.* messages from the localized catalog. Keep these labels in that namespace. Chat field labels use field.* and the host resolves ui.engine.* and ui.status.* only for declared choices. The isolated test compares both form dictionaries to the live catalog and checks that disabling and reopening an Area invalidates cached labels.

Translator has no Widget, scripts or datasets. No dataset migration is needed. Never store provider credentials in the package. Official GitHub Releases are for reading release notes and following updates. Only the signed catalog distributes official installations. Independent forks use their own release workflow.

## Contributing

Read the [contribution guide](CONTRIBUTING.md) and [development checklist](AGENTS.md). Include a synthetic regression case, describe permission and compatibility changes and report the verified ZIP digest. Keep generated archives out of Git. Record user-visible changes in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE). Retain the copyright and permission notice in copies.
