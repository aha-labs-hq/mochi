import type { Picture as PictureData } from "../../build/pictures.ts";
import { Shell } from "../layout.tsx";
import { Prose } from "../prose.tsx";
import { scenes, shotMedia } from "../scenes.ts";
import { superagentArticle } from "../superagent.ts";
import { Clauses, DownloadAction, Picture, Route } from "../ui.tsx";

/** Examples explain a decision and its handoff; none is a measured customer result. */
export const workflows = [
  {
    slug: "feishu-ai-bot",
    title: "飞书 AI 机器人：让一位懂项目的同事住进群里",
    description:
      "在飞书群里 @ 一位 AI 同事，让它依据你们选定的 GitHub 项目回答问题、记录事项、按时跟进。了解 Mochi 和普通聊天机器人的区别、怎么开始，以及它做不到什么。",
    markdown: `# 飞书 AI 机器人：让一位懂项目的同事住进群里

很多团队在飞书群里试过 AI 机器人：问一句，答一段。可一问到“我们的项目现在怎样”，通用回答就帮不上忙。它不知道你们的需求、代码和进展，也说不清依据。

Mochi 是运行在你 Mac 上的应用，它把一位 AI 同事（默认叫麻薯）带进你们的飞书或 Lark 群。它依据你们明确选定的 GitHub 项目回答问题，经授权把讨论记录成 Issue，并在之后回到同一件事上跟进。

## 和普通聊天机器人有什么不同

- **有项目上下文**：它只读取你选定的 GitHub 仓库，回答附上能打开的来源；查不到或没有权限时，会说明缺了什么。
- **记得团队的事**：同一位伙伴参与的群共享工作记忆，并记得每件事出自哪个群；不同伙伴之间互不相通。
- **能把事接下去**：有人明确交代时，它会创建或更新 GitHub Issue，新建前先比对已有事项，并保留来源讨论的链接。
- **用你自己的模型**：可以用 ChatGPT 订阅，或兼容 Responses API 的模型服务；模型用量由对应服务计费。
- **运行在你的 Mac 上**：连接、设置和工作记录保存在这台 Mac 上，不需要部署服务器。

## 在群里怎么和它说话

在一个新话题里 @ 它，说清楚你想知道或想完成的事；话题开始后，同一话题里的追问不必再 @。它收到消息会先加上表示“已收到”的表情，开始处理时换成“输入中”，回复后清除。

几个常见的开场：

- “查一下报名入口现在怎么工作，列出依据，先不要建任务。”
- “把刚才确定的范围整理成 Issue 草稿，负责人待定。”
- “每周一上午把这个项目上周合并的改动和未关闭的阻塞汇总发到这个群。”

图片和文本消息它可以直接读；PDF、Office 文件和音视频目前不能解析正文，它会说明没读到的部分，结论只依据读到的内容。

## 它做不到什么

- 它不改代码。代码、PR、Actions 和仓库设置只读；写入只限 Issue 与评论，而且需要当前消息里明确交代。
- 它不能保证答案正确。请核对它给出的来源，尤其是上线状态、外部配置这类代码里看不出的事实。
- Mac 关机、休眠或断网时它不能回复，安排也不能准点执行。
- 目前只支持飞书或 Lark，以及 GitHub；只能运行在 Apple 芯片 Mac（macOS 14 或更新版本）上。

## 怎么开始

1. 在 Apple 芯片 Mac 上[下载 Mochi](/download/)，拖进“应用程序”后打开，按提示完成一次管理员授权。
2. 连接 ChatGPT，或添加模型 API。
3. 用飞书扫码创建机器人；组织要求审批时，把 Mochi 给出的权限链接发给管理员。
4. 授权 GitHub 并选择要读的项目，把机器人加进群，开始值班。

完整步骤见[上手指南](/start/)，组织管理员关心的权限见[管理员说明](/admin/)，常见顾虑见[常见问题](/faq/)。`,
  },
  {
    slug: "discussion-to-issue",
    title: "把飞书讨论接成 GitHub Issue",
    description:
      "在飞书里确认范围和负责人，把讨论接续为 GitHub Issue。用 Mochi 保留决定的来路，让后续进展回到同一个事项。",
    markdown: `# 把飞书讨论接成 GitHub Issue，让决定有人接、能继续追

群里聊了很久，大家似乎已经达成共识。过了几天，却还要重新问：到底决定了什么，谁接了，做到哪了？需要的不是更多聊天摘要，而是一件有范围、有负责人、能继续追踪的事。

Mochi 在团队已有的飞书群里参与讨论，查阅你们选定的 GitHub 项目，经确认后记录事项。下面是一种使用方法，例子为情景说明，不是客户记录或节省时间的实测。

## 先把决定和设想分开

假设运营提出：“活动页的报名按钮不够清楚，想让第一次来的用户更容易找到。”讨论中可能出现改文案、换颜色、调整位置几种设想。此时还不应该把每个设想都变成任务。

先让麻薯核对已有实现和关联 Issue：“查一下报名入口现在怎么工作，有没有正在处理的事项。列出依据，先不要新建 Issue。”

你应当拿到的是当前实现的依据、已有事项的链接，以及仍需决定的问题。查不到或权限不足时，应明确说明缺口；不能把推测当作项目事实。

## 确认一件可交接的事

做出决定后，再给出具体范围。比如：“这次只把按钮文案改成‘报名参加’，不动报名流程。请先整理 Issue 草稿，负责人待我们确认。”

检查草稿是否具备：

- **要解决的问题**：谁在什么情境下遇到困难。
- **这次的范围**：已经决定做什么，哪些设想暂不执行。
- **验收方式**：怎样看到改动正确，例如手机和桌面都能读清按钮，原报名流程仍可用。
- **负责人和来路**：使用真实的 GitHub 账号，并保留讨论或相关事项的链接；没有确定的人就写明待分配。

团队确认后，再明确要求创建或更新对应 Issue。检查实际返回的 Issue 链接和字段，不只看一条“完成了”的回复。已有同一事项时，继续更新它，避免出现两份不同状态的记录。

## 后来的问题，回到同一个事项

下一次可以直接引用这个 Issue：“看看这件事现在的状态，有哪些更新，哪些还没确认。”把事实变化和下一步分开，比重新总结整段群聊更容易判断。

如果需要按时跟进，明确说出事项、时间和要回报的内容，并检查安排确实建立。执行依赖运行 Mochi 的 Mac、值班状态、网络和账号授权；它不是无需设备在线的云端承诺。

## 拿到什么，怎样判断有用

第一次只选一件真实、范围小的工作。目标是得到一个能打开的 Issue：决定、负责人、验收方式和来源都可核对。过后再问一次进展，看能否沿同一事项接着走，而不必重讲背景。

如果团队不使用 GitHub 管理项目，或者讨论还没有做出决定，这套方法就未必适合。Mochi 目前聚焦以 GitHub 为项目上下文的团队，也不会替团队作出业务决定或自动完成 Issue 中的工程工作。

## 开始前的条件

需要运行 Mochi 的 Mac、模型账号，以及所选飞书和 GitHub 资源的授权。设备要求见[下载页](/download/)，组织权限见[管理员说明](/admin/)。

只想先弄清项目现状，可以从[带着依据回答一个项目问题](/workflows/project-answers/)开始。`,
  },
  {
    slug: "project-answers",
    title: "在飞书里查 GitHub 项目，带着依据作判断",
    description:
      "把飞书群里的业务问题与 GitHub 项目事实对照。Mochi 查找来源、说明不确定处，帮助团队判断下一步，而不只给一个听起来合理的答案。",
    markdown: `# 在飞书里查 GitHub 项目，带着依据作判断

“这个入口现在支持什么？”“活动规则会不会和现有逻辑冲突？”一个业务判断，往往要先找到熟悉实现的人，再补上背景。真正需要的是能核对的依据，以及它对当前决定意味着什么。

Mochi 从你们明确选定的 GitHub 项目中查找信息，在飞书对话里回答并给出来源。GitHub 是共同上下文，不要求每个提出问题的人都会写代码。

## 第一次，就查一个真实功能

选一个你最近确实需要向同事确认、准备向客户介绍的功能。第一次只查这一件事，看回答能不能帮助你继续决定。

**开始前**，按[上手指南](/start/)连接自己的模型账号、飞书和一个获准访问的 GitHub 项目，让麻薯开始值班，并保持 Mac 在线。如果需要组织管理员审批，先把[管理员说明](/admin/)交给负责的人；设备与账号要求见[下载页](/download/)。

在飞书群里输入 \`@\` 并选择你们的麻薯，再发送下面的问题。把方括号换成实际项目和功能，普通文字“@麻薯”不能代替真正的提及：

> @麻薯 ［项目］的［功能］现在能向客户承诺可用吗？请分清代码是否合并、是否已经发布、是否有实际验收依据，附上能核查的来源。查不到的部分请明确说不知道。这次先查证，不创建或修改 Issue。

**怎样算有用**：打开回答中的一个来源，检查它是否真的支持对应结论。回答应让你知道可以继续做哪个决定，或还缺谁确认哪项事实。“有实现，但尚无发布依据”也可以是有用的答案。

如果没有回复，先确认真正 @ 到了已开始值班的伙伴、Mac 在线且它已加入这个群；如果找不到资料，检查选中的项目是否包含这项功能。不要把连接失败当成“项目里没有”。

做完后，保留原话题。等这件事有新进展时，在同一话题要求重新查询，比较新依据，而不是只重复上一次的结论。

## 把业务目的说清楚

不用先把问题翻译成技术术语。说明准备作出的决定、需要核对的范围和期望产出就可以。项目里没有的事实，应留作问题，而不是由智能体补全一个看似完整的故事。

## 要一份可核对的回答

有用的回答应当把三件事分开：

1. **已有事实**：相关文件、Issue 或其他可访问来源在哪里，具体支持了哪个判断。
2. **推断与限制**：哪些结论依赖条件，哪些资料尚未取得，是否可能存在不同实现。
3. **待决定的事**：为了达到业务目的，还需要谁确认哪一项选择。

抽查一个来源，看看它是否真的支持回答。需要最新状态时，明确要求重新查询；记忆里的背景不能代替当前仓库状态。

## 写在代码里，不等于已经上线

仓库能够说明一个实现或改动存在，却不一定证明生产环境已发布、用户已经看到，或某个外部配置正在生效。问“上线了吗”时，应要求说明证据来自代码、PR、发行记录还是实际环境。

没有生产证据，就保留“发布状态尚未确认”。这种边界比一个毫不犹豫的“已上线”更能帮助团队作出正确决定。Mochi 的访问仍受你选择的项目、工具能力和授权限制。

## 从答案接到行动

确定改动范围后，再让麻薯整理待办草稿，并由团队确认负责人和验收方式。参见[让聊定的事有人接续](/workflows/discussion-to-issue/)。如果暂时只需要判断，就把依据留在原对话里，不必为了使用工具而制造任务。

## 用一个真实问题检验价值

挑一个最近确实需要找同事确认的问题。检查回答是否让你能继续决定：来源能打开吗，结论对应来源吗，不确定处清楚吗，下一步是谁确认什么？如果仍然要从头解释，先找缺失的上下文，不要只增加更多提示词。

Mochi 不能保证每个答案正确，也不能从无法访问的资源中得到事实。PDF、Office 和音视频不应被默认当作已解析正文。涉及私密资料时，先阅读[隐私说明](/privacy/)，只连接完成任务需要的资源。

设备与账号条件见[下载页](/download/)。`,
  },
  {
    slug: "scheduled-follow-up",
    title: "在飞书里安排定时汇报与跟进",
    description:
      "用一句话在飞书群里安排 Mochi 按时汇总 GitHub 项目进展、提醒待办或跟进一件事。了解安排怎么建立、结果发到哪里、Mac 休眠时会怎样，以及它不会做什么。",
    markdown: `# 在飞书里安排定时汇报与跟进

“每周一给大家同步一下进展”“发布前一天提醒检查清单”，这些事交代起来只要一句话，落实下来却常常靠某个人记着。

Mochi 的“安排”让你在飞书群里直接用一句话交代这类事。到时间，麻薯依据你们选定的 GitHub 项目和公开资料调查、汇总，把结果发到约定的地方。

## 用一句话建立安排

在群里 @ 它，说清楚时间、要做的事和要回报的内容。例如：

- “每周一上午 10 点，汇总这个项目上周合并的 PR 和仍未关闭的阻塞 Issue，发在这个群。”
- “明天下午 3 点提醒我们检查发布清单 #128 里还没勾选的项。”
- “每天下班前看一下 #86 的进展，在这个话题里简单回报。”

它会复述理解的时间和内容。请核对确认，尤其是“每周”“每天”这类频率和具体时刻。之后想改时间或内容，也可以直接在群里说。

## 结果发到哪里

默认在发起安排的群里发一条完整的结果，并附上原讨论的链接；如果你要求安静跟进，它会回到约定的话题里回复。“这里”指你交代安排时所在的群或话题，修改时间或内容不会悄悄改变去向。

在 Mochi 的设置里，可以按伙伴查看全部安排，暂停、恢复或取消其中任何一条。

## 安排不会做什么

- **只调查、汇总和提醒**：定时执行时它不会创建或修改 Issue，不运行命令，也不写入任何外部服务。到点不等于有人当场授权；需要改动时，它会把建议交给团队决定。
- **授权变了就停下**：交代时绑定的群、项目或连接后来被移除或改变，相关安排会停下，不会改用别的资源。
- **不保证准点**：安排运行在你的 Mac 上。关机、休眠或断网期间到点的工作不会执行；恢复后，周期安排只补最近一次，一次性的安排会迟到执行一次。

## 让汇报真正有用

先从一件团队确实需要定期看的事开始，比如每周的阻塞清单。汇报里的每条结论都应能点开来源；如果几次下来没人看，就取消它，而不是再加更多安排。

想先了解它怎么查项目，可以读[在飞书里查 GitHub 项目](/workflows/project-answers/)；要把汇报里的问题接成任务，见[把飞书讨论接成 GitHub Issue](/workflows/discussion-to-issue/)。下载与设备要求见[下载页](/download/)。`,
  },
  {
    slug: "chatgpt-in-feishu",
    title: "在飞书群里用 ChatGPT：用自己的订阅，读自己的项目",
    description:
      "用你自己的 ChatGPT Plus 或 Pro 订阅，或兼容 Responses API 的模型服务，在飞书群里回答团队的项目问题。了解怎么连接、费用由谁承担、哪些内容会发给模型。",
    markdown: `# 在飞书群里用 ChatGPT：用自己的订阅，读自己的项目

把 ChatGPT 接进飞书群，常见做法是部署一个转发机器人：消息发给模型，回复贴回群里。它能聊天，却不知道你们项目里正在发生什么，也很难交代清楚费用、密钥和数据去了哪里。

Mochi 换了一种方式：模型连接属于你自己，项目上下文来自你们选定的 GitHub 仓库，整个服务运行在你的 Mac 上。

## 两种模型连接

- **ChatGPT 订阅**：在 Mochi 里点“连接 ChatGPT”，用浏览器登录你的 ChatGPT Plus 或 Pro 账号。之后群里的对话使用这个订阅，不需要另外申请 API Key。
- **模型 API**：在设置里添加兼容 OpenAI Responses API 的服务，填写服务地址、模型 ID 和 API Key。可以同时保存多个连接，并为每位伙伴分别选择模型和思考深度。

API Key 通过系统的安全输入框交给这台 Mac 上的隔离运行环境保存，不会出现在界面、日志或诊断报告里。模型用量由对应服务按它们的规则计费，Mochi 不提供模型额度。

## 哪些内容会发给模型

回答一个问题时，完成任务所需的消息、话题和群里的近期上下文、图片，以及它从 GitHub 或公开网页读到的资料，会发给你连接的模型服务。没有选定的项目、其他伙伴的记忆和你的个人文件不会进入对话。完整说明见[隐私说明](/privacy/)。

## 和直接用 ChatGPT 有什么不同

在 ChatGPT 里问项目问题，需要你自己复制代码、粘贴背景，再把结论转述回群里。Mochi 让问题留在团队讨论的原处：它读取选定的仓库，给出可打开的来源，需要时把决定接成 Issue。讨论、依据和后续事项都在一处。

它也比通用聊天更克制：查不到就说查不到，推断会标明是推断；要写入 GitHub，必须有人在当前消息里明确交代。

## 适合谁

- 团队用飞书或 Lark 沟通，用 GitHub 管理需求、代码和进展；
- 不写代码的同事也常要问“这个功能现在怎样”“这件事谁在做”；
- 已经有 ChatGPT 订阅或模型 API，希望由自己掌握模型和费用。

如果团队主要用钉钉、企业微信或 Slack，或者项目不在 GitHub 上，Mochi 目前还不适合。

## 开始

在 Apple 芯片 Mac 上[下载 Mochi](/download/)，首次准备完成后先连接模型，再接入飞书和 GitHub。步骤见[上手指南](/start/)；想先看它怎么回答项目问题，可以读[在飞书里查 GitHub 项目](/workflows/project-answers/)。`,
  },
] as const;

const workflowsIntro = `# Mochi 实际用法：在飞书里查项目、接工作、按时跟进

在飞书或 Lark 群里，Mochi 是一位懂你们 GitHub 项目的 AI 同事。下面每篇都从一个具体场景出发，说明怎么开始、应当拿到什么，以及它做不到什么。例子是情景说明，不是客户记录。

不是每次讨论都需要新任务，也不是每个答案都值得直接相信。从你现在卡住的一步开始。`;

/** Each usage opens on the moment of the film it belongs to. */
const stills: Record<
  (typeof workflows)[number]["slug"],
  { picture: PictureData; focus: string }
> = {
  "feishu-ai-bot": { picture: shotMedia.arrival.last.wide, focus: "50% 30%" },
  "project-answers": { picture: scenes.waiting, focus: "50% 60%" },
  "discussion-to-issue": { picture: scenes.morning, focus: "50% 45%" },
  "scheduled-follow-up": { picture: scenes.clock, focus: "50% 45%" },
  "chatgpt-in-feishu": {
    picture: shotMedia.night.last.wide,
    focus: "50% 25%",
  },
};

export function Workflow({ slug }: { slug: string }) {
  const workflow = workflows.find((item) => item.slug === slug);
  if (!workflow) throw new Error(`Unknown workflow: ${slug}`);
  const { picture, focus } = stills[workflow.slug];
  return (
    <Shell>
      <article className="site-container reading">
        <div
          className="reading-still"
          style={{ viewTransitionName: `usage-${workflow.slug}` }}
        >
          <Picture
            picture={picture}
            alt=""
            sizes="(min-width: 1400px) 1256px, 92vw"
            className="size-full object-cover"
            focus={focus}
            priority
          />
        </div>
        <div className="reading-measure">
          <Prose markdown={workflow.markdown} />
          <section className="reading-end">
            <h2 className="mb-3 text-title font-semibold">
              带一件真实的事来试试
            </h2>
            <p className="mb-8 text-muted">
              从你们最近反复解释的一个问题，或一件讨论后没有接续的工作开始。
              先用一个小任务判断 Mochi 是否适合。
            </p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
              <DownloadAction />
              <Route href="/workflows/">看看其他用法</Route>
            </div>
          </section>
        </div>
      </article>
    </Shell>
  );
}

export function Workflows() {
  return (
    <Shell>
      <article className="site-container reading">
        <div className="max-w-[46rem]">
          <Prose markdown={workflowsIntro} />
        </div>
        <div className="usage">
          {workflows.map((workflow) => {
            const { picture, focus } = stills[workflow.slug];
            return (
              <section key={workflow.slug} className="usage-item">
                <div
                  className="usage-still"
                  style={{ viewTransitionName: `usage-${workflow.slug}` }}
                >
                  <Picture
                    picture={picture}
                    alt=""
                    sizes="(min-width: 900px) 620px, 92vw"
                    className="size-full object-cover"
                    focus={focus}
                    settle
                  />
                </div>
                <div>
                  <h2>
                    <a
                      href={`/workflows/${workflow.slug}/`}
                      className="usage-link transition-colors hover:text-primary"
                    >
                      <Clauses text={workflow.title} />
                    </a>
                  </h2>
                  <p className="mt-4 max-w-[32em] text-muted">
                    {workflow.description}
                  </p>
                </div>
              </section>
            );
          })}
        </div>
        <section className="reading-end max-w-[46rem]">
          <p className="mb-3 text-caption text-muted">Mochi 观点</p>
          <h2 className="mb-4 text-title font-semibold">
            <a
              className="transition-colors hover:text-primary"
              href={superagentArticle.path}
            >
              {superagentArticle.name}
            </a>
          </h2>
          <p className="text-muted">{superagentArticle.description}</p>
        </section>
      </article>
    </Shell>
  );
}
