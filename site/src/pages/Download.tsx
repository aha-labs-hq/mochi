import backdrop from "../../../installer/Resources/MochiDiskImageBackground.png?w=768,1200,1536&picture";
import { useSite } from "../context.ts";
import { ReleaseDownload, ReleaseFiles } from "../downloads.tsx";
import { betaApplicationUrl, needs, releaseName } from "../facts.ts";
import { Shell } from "../layout.tsx";
import { Action, Picture, Route } from "../ui.tsx";

/**
 * Only accepted release facts enable downloads; other builds invite teams
 * into the beta through its application form.
 */
export function Download() {
  const { release } = useSite();
  return (
    <Shell>
      <section className="site-container reading">
        <div className="site-grid items-end gap-y-12">
          <div className="col-span-4 md:col-span-12 lg:col-span-5 lg:self-center">
            <p className="mb-4 text-small font-medium">
              {release ? releaseName(release) : "内测中"}
            </p>
            <h1 className="phrase font-song page-title">
              {release ? "下载 Mochi" : "申请内测"}
            </h1>
            <p className="mt-6 max-w-[26em] text-lead text-muted">
              {release
                ? "下载到 Mac，接上你们的飞书与 GitHub。让麻薯从同一份项目全貌里，接住群里的问题和工作。"
                : "正式版发布之前，我们先和少量团队一起用 Mochi，名额有限。告诉我们你们的团队和想解决的事，我们会通过你留下的联系方式和你联系。安装包完成 Apple 公证之后才会发出。"}
            </p>
            {release ? (
              <ReleaseDownload release={release} />
            ) : (
              <>
                <div className="mt-10">
                  <Action href={betaApplicationUrl}>填写内测申请</Action>
                </div>
                <p className="mt-4 text-small text-muted">
                  称呼、联系方式和一个具体需求就够了，其余选填。
                  <Route href="/privacy/" className="ml-1">
                    申请资料如何处理
                  </Route>
                </p>
              </>
            )}
          </div>
          <div className="col-span-4 md:col-span-12 lg:col-span-6 lg:col-start-7">
            <div className="overflow-hidden rounded-[32px] bg-note">
              <Picture
                picture={backdrop}
                alt="草地上，麻薯抱着一台小电脑往前走"
                sizes="(min-width: 1024px) 620px, 92vw"
                className="aspect-[5/4] h-auto w-full origin-[44%_100%] scale-[1.42] object-cover object-[44%_100%]"
                priority
              />
            </div>
          </div>
        </div>
        <div className="site-grid mt-16 gap-y-14 md:mt-24">
          <div className="col-span-4 md:col-span-5">
            <h2 className="text-title font-semibold">开始之前，准备好</h2>
            <ul className="mt-5 space-y-2.5 text-muted">
              {needs(release).map((need) => (
                <li key={need}>{need}</li>
              ))}
            </ul>
            {!release && (
              <p className="mt-8 text-small text-muted">
                正式版发布后，这一页会提供安装包、适用的设备与系统，以及每个文件的校验值。
              </p>
            )}
            <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              <Route href="/start/">上手指南</Route>
              <Route href="/admin/">给管理员的说明</Route>
            </p>
          </div>
          {release && (
            <div className="col-span-4 md:col-span-7 lg:col-span-6 lg:col-start-7">
              <ReleaseFiles release={release} />
            </div>
          )}
        </div>
      </section>
    </Shell>
  );
}
