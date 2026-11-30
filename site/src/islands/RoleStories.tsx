import { type CSSProperties, useRef, useState } from "react";
import { participants } from "../../../controlApp/src/ui/introductionContent.ts";
import { Conversation, Transcript } from "../conversation.tsx";
import { avatars } from "../media.ts";
import { stories } from "../threads.ts";
import { Phrases, Picture } from "../ui.tsx";

/** What each profession stops having to do, in its own words; `|` may break. */
const relief: Record<string, string> = {
  product: "搁置的需求，|捡起来就知道|还差什么",
  operations: "发给客户之前，|确认每句话|都是真的",
  design: "用真实反馈，|给设计决定|撑腰",
  engineering: "开工前，|不用挨个|找人问一遍",
  lead: "不开同步会，|也知道|谁需要接一下",
};
for (const story of stories)
  if (!relief[story.id]) throw new Error(`No relief line for ${story.id}`);

/** The felt each portrait was photographed on, sampled from the portrait. */
const felt: Record<string, { wall: string; ink: string }> = {
  jules: { wall: "#efe2be", ink: "var(--color-ink)" },
  nora: { wall: "#e9d8de", ink: "var(--color-ink)" },
  theo: { wall: "#8499ca", ink: "#1c2234" },
  evan: { wall: "#7b342c", ink: "var(--color-wool)" },
  riley: { wall: "#8ab4b2", ink: "#17302f" },
};

const ignore = () => {};

function Title({ story }: { story: (typeof stories)[number] }) {
  return (
    <header className="mb-1 pb-4">
      <p className="mb-1.5 text-caption text-muted">
        {participants[story.perspective!].name} 的视角，示例对话
      </p>
      <h3 className="text-[17px] leading-6 font-medium">{story.title}</h3>
    </header>
  );
}

export function RoleStories({ initial }: { initial: string }) {
  const [selected, setSelected] = useState(initial);
  // Only a reader's own choice is animated, never the first view.
  const [touched, setTouched] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const story = stories.find((item) => item.id === selected) ?? stories[0]!;
  const colours = felt[story.perspective!]!;

  const pick = (id: string) => {
    setSelected(id);
    setTouched(true);
  };
  const choose = (index: number) => {
    pick(stories[index]!.id);
    tabs.current[index]?.focus();
  };

  return (
    <div
      className="roles"
      data-touched={touched ? "" : undefined}
      style={
        {
          "--wall": colours.wall,
          "--words": colours.ink,
          "--chosen": stories.indexOf(story),
        } as CSSProperties
      }
    >
      <div className="roles-side">
        <div className="roles-relief">
          {stories.map((item) => (
            <p
              key={item.id}
              aria-hidden={item.id !== story.id}
              data-current={item.id === story.id}
              className="font-song"
            >
              <Phrases text={relief[item.id]!} />
            </p>
          ))}
        </div>
        <div role="tablist" aria-label="选择你的职能" className="roles-tabs">
          {stories.map((item, index) => {
            const active = item.id === story.id;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`role-${item.id}`}
                aria-selected={active}
                aria-controls="role-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => pick(item.id)}
                onKeyDown={(event) => {
                  const step = {
                    ArrowRight: 1,
                    ArrowDown: 1,
                    ArrowLeft: -1,
                    ArrowUp: -1,
                  }[event.key];
                  if (step)
                    choose((index + step + stories.length) % stories.length);
                  else if (event.key === "Home") choose(0);
                  else if (event.key === "End") choose(stories.length - 1);
                  else return;
                  event.preventDefault();
                }}
                className="roles-tab"
              >
                <span className="roles-portrait">
                  <Picture
                    picture={avatars[item.perspective!]}
                    alt=""
                    sizes="96px"
                    className="size-full"
                  />
                </span>
                <span className="roles-name">{item.role}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div
        id="role-panel"
        role="tabpanel"
        aria-labelledby={`role-${story.id}`}
        className="min-w-0"
      >
        <div className="roles-talk">
          {/* Every story holds its place, so that choosing another never
              changes the panel's height or moves what comes after it. */}
          {stories.map((item) => (
            <div key={item.id} aria-hidden inert className="roles-place">
              <Title story={item} />
              <div>
                <Transcript thread={item} inspect={ignore} place />
              </div>
            </div>
          ))}
          <Conversation
            key={story.id}
            thread={story}
            playback="in-view"
            className="roles-shown"
          >
            <Title story={story} />
          </Conversation>
        </div>
      </div>
    </div>
  );
}
