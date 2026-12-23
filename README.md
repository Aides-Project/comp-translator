# Translator

Use Translator in Aides 0.8.0 or later with the native translation form and host model capability v1. In a disposable workspace install the inspected package, join an Area and enable Translation, the Translator view and the optional Plan a translation Skill. The Skill can guide a Chat in English or Chinese. Only the view can request a model call.

## Translate a selection

Enter two lines and choose the second. Try “Welcome {{user}}” with Welcome → 欢迎, source en, target zh-Hans and formal tone. Choose your own available model. Check the destination, selection, matching terms and output limit in the review. Correct an automatically detected source with an explicit language code before a new request. Compare the result with the original before copying it. Check names, placeholders, numbers and code carefully.

The request uses the workspace model connection. No provider credentials belong in this package. A cloud request can send selected passages and matching terms to the chosen provider and may incur charges. Stop if access is denied or the chosen model is unavailable. Never rely on a different destination as a fallback. Choose a smaller selection if the budget is too low. A cancelled or uncertain call may have used tokens. Check the host receipt before trying again.

No Widget, automatic calls, scripts, datasets or translation history. Copy reviewed text before leaving. Aides controls approval, usage and receipts. External provider retention follows the selected connection. This initial version has no storage migration. Remove the Area binding to revoke access. Rebind explicitly after reinstalling.

## 使用方法

在领域中启用翻译服务和翻译页面。聊天技能可协助确定语言、语气和术语，不会代为调用模型。粘贴文本后选段，例如选择“欢迎 {{user}}”，填写术语“欢迎”对应“Welcome”，源语言 zh-Hans、目标语言 en。自动识别有误时可改填语言代码。指定可用模型，核对所选内容、匹配术语、发送位置和用量上限后再批准。

云端请求可能收费。无权限、模型不可用或用量超限时请停止。取消或结果未知时请先检查回执。离开前复制已校对的译文，组件本身不保留历史。

## Development

Use Node.js 24.12 or later with a reviewed checkout of Aides-Project/components. The reusable workflows share one pinned revision. Run these checks from a clean checkout with an empty dist directory.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
export AIDES_COMPONENT_CLI="$PWD/.aides-tools/cli/index.mts"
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

With AIDES_DEBUG_SERVER set to the absolute path of a compatible macOS debug AidesServer, run the following test. It creates a temporary workspace on loopback, installs the verified ZIP and uses the offline translation-fixture mock. The mock substitutes glossary entries. Its results test alignment and routing, not translation quality. It neither downloads model weights nor connects to a hosted model.

~~~sh
node test/isolated.mjs dist/translator-1.0.0.zip
~~~

Lines use zero-based IDs. Blank lines count but cannot be translated. Choose up to 32 passages totalling 12 KiB UTF-8. An unaligned or changed protected token leaves that translation blank. Keep the accepted results and correct the glossary or source setting before retrying only failed passages under a new approval.
