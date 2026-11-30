import { Island } from "../islands/index.tsx";
import { Shell } from "../layout.tsx";
import { Action } from "../ui.tsx";

export function NotFound() {
  return (
    <Shell>
      <section className="site-container flex flex-col items-center pt-20 pb-28 text-center md:pt-28 md:pb-36">
        <div className="w-[240px] border-b-2 border-ink/80">
          <div className="relative mx-auto -mb-[17px] w-[200px]">
            <Island.WakingMochi />
          </div>
        </div>
        <h1 className="font-song page-title mt-12">这一页不存在</h1>
        <p className="mt-4 text-muted">
          链接可能已经变了。回到首页看看麻薯能做什么。
        </p>
        <div className="mt-10">
          <Action href="/">回到首页</Action>
        </div>
      </section>
    </Shell>
  );
}
