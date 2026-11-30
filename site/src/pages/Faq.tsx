import { faq } from "../faq.ts";
import { Shell } from "../layout.tsx";
import { Prose } from "../prose.tsx";
import { DownloadAction, Route } from "../ui.tsx";

const markdown = `# Mochi 常见问题

关于数据、权限、设备、模型费用和支持范围的直接回答。更细的说明见[上手指南](/start/)、[隐私说明](/privacy/)和[给管理员的说明](/admin/)。

${faq.map(([question, answer]) => `## ${question}\n\n${answer}`).join("\n\n")}`;

/** Every question on one readable, indexable page; the home page shows the first ones. */
export function Faq() {
  return (
    <Shell>
      <article className="site-container reading">
        <div className="reading-measure">
          <Prose markdown={markdown} />
          <section className="reading-end">
            <h2 className="mb-3 text-title font-semibold">
              还想先看看它怎么工作
            </h2>
            <p className="mb-8 text-muted">
              每篇实际用法都从一个场景出发，说明怎么开始和它做不到什么。
            </p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
              <DownloadAction />
              <Route href="/workflows/">看看实际用法</Route>
            </div>
          </section>
        </div>
      </article>
    </Shell>
  );
}
