/**
 * The app window, still, explained one part at a time as the page scrolls: the category cards, the list, the views,
 * the accounts and the four folders. The scroll drives a camera that zooms into each part, then back out to the
 * whole window before the next one, and a caption under the window says what the part is.
 */
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";

import { ChevronLeft } from "lucide-react";

import { FLAT_KEY } from "@/components/ui/keys";
import { cn } from "@/lib/utils";

import { ARRIVALS, CATEGORIES, CHIPS, LAST_WEEK, P, PINNED, YESTERDAY, type AccountId, type CategoryId, type Chip, type Row } from "~/lib/demo";
import { Avatar, CardHead, CardPlate, ChipLine, ListGroupHeading, ThreadRow } from "~/parts/mail";
import { AppWindow, FOLDERS, ListHeader, Rail, type FolderId, type HeaderControls, type View } from "~/parts/window";

export const HERO_W = 1240;
export const HERO_H = 760;
const SHOWN: CategoryId[] = ["invitations", "notifications", "codes", "receipts", "newsletters"];
const TODAY = ARRIVALS.filter((a) => !a.to).map((a) => a.row);

export interface Note {
  target: "cards" | "list" | "views" | "accounts" | "folders";
  title: string;
  text: string;
}

export const NOTES: Note[] = [
  {
    target: "cards",
    title: "Categories",
    text: "Invitations, notifications, codes, receipts and newsletters each fold into one card. They sort themselves.",
  },
  {
    target: "list",
    title: "Your list",
    text: "What is left is the mail written to you, by day, with what you pinned on top.",
  },
  {
    target: "views",
    title: "Three views",
    text: "Smart groups mail as above, Sender gathers it by who sent it, and List shows every conversation.",
  },
  {
    target: "accounts",
    title: "Every account in one list",
    text: "Gmail, Outlook and any IMAP account together, or one at a time.",
  },
  {
    target: "folders",
    title: "Four places",
    text: "Inbox, Archive, Trash and Spam: the only places mail can be. Turn on any of them to see what is in it.",
  },
];


/**
 * The tour's length, in steps of scroll: a short lead-in on the whole window, one step per note, then the window alone
 * again for the reader to click around in before the page moves on.
 */
const LEAD = 0.4;
const TAIL = 0.6;
export const TOUR_LENGTH = LEAD + NOTES.length + TAIL;

/** Where a scroll `value` (0 to 1) is in steps: below 0 is the lead-in, from `NOTES.length` on the end. */
function stepAt(value: number) {
  return value * TOUR_LENGTH - LEAD;
}

/** The note shown at a scroll `value` (0 to 1), or -1 for none. */
export function noteFor(value: number): number {
  const index = Math.floor(stepAt(value));
  return index >= NOTES.length ? -1 : Math.max(-1, index);
}

/* ---------------------------------------------------------------- The camera ---------------------------------------------------------------- */

/** A window point `p` is drawn at `p * s + (x, y)` in the frame. */
interface Camera {
  s: number;
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shares of a note's stretch of scroll spent zooming in and zooming out; the rest holds on the part. */
const ZOOM_IN = 0.25;
const ZOOM_OUT = 0.25;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Slow at both ends, so the camera eases into and out of each move. */
const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

/**
 * Where the tour is at a scroll `value`: the note, how far the camera is zoomed into it (0 is the whole window, 1 is
 * the part) and, for a part seen in several shots, how far along them it has panned (0 to shots - 1).
 */
function tourAt(value: number, shots: number) {
  const position = stepAt(value);
  const index = Math.floor(position);
  if (index < 0 || index >= NOTES.length) return { index: -1, zoom: 0, pan: 0 };
  const t = position - index;
  const zoom = ease(t < ZOOM_IN ? t / ZOOM_IN : t > 1 - ZOOM_OUT ? (1 - t) / ZOOM_OUT : 1);
  const held = clamp((t - ZOOM_IN) / (1 - ZOOM_IN - ZOOM_OUT), 0, 1) * (shots - 1);
  // Between two shots the camera rests a moment on each before it moves on.
  const step = Math.min(Math.floor(held), Math.max(0, shots - 2));
  const pan = step + ease((held - step - 0.2) / 0.6);
  return { index, zoom, pan };
}

/**
 * The camera part way (`t`, 0 to 1) from `a` to `b`. The scale changes evenly to the eye (geometrically) about the one
 * point both cameras draw in the same place, so a zoom is a zoom and not a slide; at equal scales it is a pan.
 */
function between(a: Camera, b: Camera, t: number): Camera {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const s = a.s * Math.pow(b.s / a.s, t);
  if (Math.abs(b.s - a.s) < 1e-4) return { s, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const fx = (a.x - b.x) / (b.s - a.s);
  const fy = (a.y - b.y) / (b.s - a.s);
  return { s, x: a.s * fx + a.x - s * fx, y: a.s * fy + a.y - s * fy };
}

/** The screen the camera films for: its size, and the part of it a framed part must stay inside. */
interface Screen {
  width: number;
  height: number;
  /** Below the site's header, above the caption, inside the side margins. */
  area: Box;
}

function screenFor(width: number, height: number, lens: Lens): Screen {
  const { top, bottom, side } = lens.insets;
  return { width, height, area: { x: side, y: top, width: Math.max(1, width - side * 2), height: Math.max(1, height - top - bottom) } };
}

/** The camera that shows the whole window, at most at its real size, centered in the screen's area. */
function wholeWindow({ area }: Screen): Camera {
  const s = Math.min(1, area.width / HERO_W, area.height / HERO_H);
  return { s, x: area.x + (area.width - HERO_W * s) / 2, y: area.y + (area.height - HERO_H * s) / 2 };
}

/**
 * The camera that fills the screen with `box`: as large as it fits in the area with `margin` around it (up to `most`),
 * centered there. The window is kept over the whole screen where it is big enough, so no page shows around it, except
 * above it, under the site's header.
 */
function framing(box: Box, screen: Screen, most: number, margin: number): Camera {
  const { area } = screen;
  const whole = wholeWindow(screen);
  const s = Math.max(whole.s, Math.min(most, (area.width - margin * 2) / box.width, (area.height - margin * 2) / box.height));
  const place = (start: number, end: number, size: number, boxStart: number, boxLength: number, areaStart: number, areaLength: number) => {
    const wanted = areaStart + areaLength / 2 - (boxStart + boxLength / 2) * s;
    const a = start;
    const b = end - size * s;
    return clamp(wanted, Math.min(a, b), Math.max(a, b));
  };
  // A window shorter than the screen (on a phone) sits right under the header, leaving any room at the bottom.
  const short = HERO_H * s < screen.height - area.y;
  return {
    s,
    x: place(0, screen.width, HERO_W, box.x, box.width, area.x, area.width),
    y: short ? area.y : place(area.y, screen.height, HERO_H, box.y, box.height, area.y, area.height),
  };
}

/** Where an element sits inside the window, in window pixels, whatever the camera is doing (offsets ignore transforms). */
function offsetBox(root: HTMLElement, element: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

function union(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
}

/** How the camera is set for each size of screen. */
interface Lens {
  /** Cards shown at once: the camera pans across the row in steps of this many. */
  cards: number;
  /** The corner of the list shown: the names and subjects of its first rows. */
  list: { width: number; height: number };
  /** The largest scale, in screen pixels per window pixel. */
  most: number;
  margin: number;
  /** Room kept free on the screen: the site's header at the top, the caption at the bottom. */
  insets: { top: number; bottom: number; side: number };
}

const DESKTOP: Lens = { cards: 3, list: { width: 680, height: 340 }, most: 2.4, margin: 24, insets: { top: 84, bottom: 150, side: 40 } };
const PHONE: Lens = { cards: 2, list: { width: 470, height: 300 }, most: 0.9, margin: 8, insets: { top: 80, bottom: 190, side: 12 } };

/**
 * The boxes the camera frames for a note, one after another: the cards, too wide to read at once, in two shots from
 * the first to the last; any other part in one.
 */
function shotsOf(root: HTMLElement, target: Note["target"], lens: Lens): Box[] {
  const element = root.querySelector<HTMLElement>(`[data-note="${target}"]`);
  if (!element) return [];
  if (target === "cards") {
    const cards = Array.from(element.children).map((child) => offsetBox(root, child as HTMLElement));
    if (cards.length <= lens.cards) return [union(cards)];
    return [union(cards.slice(0, lens.cards)), union(cards.slice(-lens.cards))];
  }
  const box = offsetBox(root, element);
  if (target === "list") return [{ ...box, width: Math.min(box.width, lens.list.width), height: Math.min(box.height, lens.list.height) }];
  return [box];
}

/**
 * The camera, driven by the scroll alone: `transform` for the window on a `width` × `height` screen, `caption` (0 to 1)
 * for the caption's opacity, and the note in view. Nothing here runs on a timer, so it stays with the scroll exactly.
 */
function useTourCamera(progress: MotionValue<number>, lens: Lens, width: number, height: number) {
  const root = useRef<HTMLDivElement>(null);
  const shots = useRef<Partial<Record<Note["target"], Box[]>>>({});
  const [index, setIndex] = useState(() => noteFor(progress.get()));
  const [live, setLive] = useState(false);
  const transform = useMotionValue("none");
  const caption = useMotionValue(0);

  const update = useCallback(
    (value: number) => {
      const screen = screenFor(width, height, lens);
      const whole = wholeWindow(screen);
      const probe = tourAt(value, 1);
      const boxes = probe.index >= 0 ? (shots.current[NOTES[probe.index].target] ?? []) : [];
      const { index, zoom, pan } = tourAt(value, Math.max(1, boxes.length));
      setIndex(index);
      // Past the last part the window is the reader's to click around in.
      const after = stepAt(value) - NOTES.length;
      setLive(after >= 0);
      let camera = whole;
      if (boxes.length > 0 && width > 0) {
        const step = Math.min(Math.floor(pan), boxes.length - 1);
        const from = framing(boxes[step], screen, lens.most, lens.margin);
        const to = framing(boxes[Math.min(step + 1, boxes.length - 1)], screen, lens.most, lens.margin);
        camera = between(whole, between(from, to, pan - step), zoom);
      }
      transform.set(`translate(${camera.x}px, ${camera.y}px) scale(${camera.s})`);
      // The caption shows once the camera is most of the way in, and leaves as it starts back out.
      caption.set(after >= 0 ? clamp(after / 0.2, 0, 1) : clamp((zoom - 0.55) / 0.4, 0, 1));
    },
    [width, height, lens, transform, caption],
  );

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const measure = () => {
      // A part the reader hid while clicking around (the cards, in the List view) keeps where it was last seen.
      const found: Partial<Record<Note["target"], Box[]>> = { ...shots.current };
      for (const note of NOTES) {
        const boxes = shotsOf(node, note.target, lens);
        if (boxes.length > 0) found[note.target] = boxes;
      }
      shots.current = found;
      update(progress.get());
    };
    measure();
    void document.fonts?.ready.then(measure);
  }, [lens, progress, update]);

  useMotionValueEvent(progress, "change", update);
  return { root, index, live, transform, caption };
}

/* ---------------------------------------------------------------- The scene ---------------------------------------------------------------- */

/**
 * The window and its caption over the whole screen; `progress` (0 to 1, from the page's scroll) drives the camera.
 * It fills the box it is put in (the pinned screen of the hero), and zooming in fills that box with the part.
 */
export function HeroScene({ progress, phone = false }: { progress: MotionValue<number>; phone?: boolean }) {
  const screen = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // The whole window is too small to tap on a phone, so it stays a picture there: no clicking around at the end.
  const { root, index, live, transform, caption } = useTourCamera(progress, phone ? PHONE : DESKTOP, size.width, size.height);
  const interactive = live && !phone;

  useLayoutEffect(() => {
    const node = screen.current;
    if (!node) return;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={screen} className="absolute inset-0 overflow-hidden">
      <motion.div
        ref={root}
        className="absolute left-0 top-0 origin-top-left text-foreground"
        style={{ width: HERO_W, height: HERO_H, transform, visibility: size.width ? "visible" : "hidden" }}
      >
        <WindowContents live={interactive} />
      </motion.div>
      <Caption index={index} live={interactive} opacity={caption} phone={phone} />
    </div>
  );
}

/* ---------------------------------------------------------------- The window ---------------------------------------------------------------- */

/** What a card opens on: one line per sender, worded for its category (invented, like the rest of the demo). */
const CARD_MAIL: Record<CategoryId, (chip: Chip) => [subject: string, snippet: string]> = {
  invitations: () => ["Invitation: Thursday 4 pm", "You have been invited. Accept, decline or propose a new time."],
  notifications: () => ["New activity on your account", "Here is a summary of what changed since your last visit."],
  codes: (chip) => [`Your sign-in code is ${chip.code ?? ""}`, "It expires in ten minutes. If this wasn't you, ignore this email."],
  receipts: () => ["Your receipt", "Thanks for your order. Your payment was received and a copy is attached."],
  newsletters: () => ["This week's issue", "Five things worth reading this week, and one worth skipping."],
  ads: () => ["This weekend only", "Everything in the shop is a little cheaper until Sunday night."],
};

const ACCOUNT_CYCLE: (AccountId | "all")[] = ["all", "gmail", "uni", "outlook"];

/** The mail each folder adds to the list when its key is turned on (invented). */
const FOLDER_ROWS: Record<Exclude<FolderId, "inbox">, Row[]> = {
  archive: [
    {
      id: "fa1",
      from: P.ana,
      subject: "Photos from the offsite",
      snippet: "Here they are, the good ones and the ones with Ravi mid-sentence.",
      account: "gmail",
      time: "Nov 12",
    },
  ],
  trash: [
    {
      id: "ft1",
      from: P.sam,
      subject: "Old thread: parking passes",
      snippet: "Never mind, the office sorted it out this morning.",
      account: "outlook",
      time: "Nov 10",
    },
  ],
  spam: [
    {
      id: "fs1",
      from: { name: "Prize Desk", email: "win@prize-desk.example", brand: "#c42a63" },
      subject: "You have been selected!!!",
      snippet: "Claim your reward today, no purchase necessary.",
      account: "gmail",
      time: "Nov 9",
    },
  ],
};

function cardRows(id: CategoryId): Row[] {
  return CHIPS[id].map((chip, i) => ({
    id: `card-${chip.id}`,
    from: chip.from,
    subject: CARD_MAIL[id](chip)[0],
    snippet: CARD_MAIL[id](chip)[1],
    unread: chip.unread,
    account: (["gmail", "outlook", "uni"] as const)[i % 3],
    time: `Nov ${24 - i}`,
  }));
}

/** The state the window starts in, and goes back to whenever the tour runs again. */
interface Play {
  view: View;
  account: AccountId | "all";
  folders: FolderId[];
  card: CategoryId | null;
  selected: string | null;
  read: string[];
}

const START: Play = { view: "Smart", account: "all", folders: ["inbox"], card: null, selected: null, read: [] };

/**
 * The app window the tour explains. Once the tour is over (`live`) it answers a few clicks, just enough to get the
 * feel: the views, the accounts, the folder keys, opening a card and choosing a row. Scrolling back into the tour puts
 * it back as it was.
 */
function WindowContents({ live = false }: { live?: boolean }) {
  const [play, setPlay] = useState<Play>(START);
  useLayoutEffect(() => {
    if (!live) setPlay(START);
  }, [live]);
  const set = (change: Partial<Play>) => setPlay((p) => ({ ...p, ...change }));

  const controls: HeaderControls | undefined = live
    ? {
        view: play.view,
        onView: (view) => set({ view, card: null }),
        account: play.account,
        onAccount: () => set({ account: ACCOUNT_CYCLE[(ACCOUNT_CYCLE.indexOf(play.account) + 1) % ACCOUNT_CYCLE.length] }),
        folders: play.folders,
        onFolder: (id) => {
          const on = play.folders.includes(id) ? play.folders.filter((f) => f !== id) : [...play.folders, id];
          // At least one folder is always shown.
          if (on.length > 0) set({ folders: FOLDERS.map((f) => f.id).filter((f) => on.includes(f)) });
        },
      }
    : undefined;

  const mine = (rows: Row[]) => rows.filter((row) => play.account === "all" || row.account === play.account);
  const extra = (["archive", "trash", "spam"] as const).flatMap((f) =>
    play.folders.includes(f) ? FOLDER_ROWS[f].map((row) => ({ row, folder: f })) : [],
  );
  const inbox = play.folders.includes("inbox");
  const folderOf = new Map(extra.map((e) => [e.row.id, e.folder]));

  const rowOf = (row: Row) => {
    const folder = folderOf.get(row.id);
    const Icon = folder ? FOLDERS.find((f) => f.id === folder)!.icon : null;
    return (
      <ThreadRow
        key={row.id}
        row={live && play.read.includes(row.id) ? { ...row, unread: false } : row}
        selected={live && play.selected === row.id}
        className={live ? "cursor-default hover:plate-1" : undefined}
        trailing={Icon ? <Icon className="size-3.5 text-muted-foreground" /> : undefined}
        // The click only selects the row and marks it read; the demo has no reading pane.
        onClick={live ? () => set({ selected: row.id, read: [...play.read, row.id] }) : undefined}
      />
    );
  };

  const groups: [string, Row[]][] = [
    ["Pinned", inbox ? [PINNED] : []],
    ["Today", [...(inbox ? TODAY : []), ...extra.map((e) => e.row)]],
    ["Yesterday", inbox ? YESTERDAY : []],
    ["Last Week", inbox ? LAST_WEEK : []],
  ];

  let list: React.ReactNode;
  if (play.card) {
    const category = CATEGORIES.find((c) => c.id === play.card)!;
    list = (
      <>
        <button
          type="button"
          onClick={() => set({ card: null })}
          className={cn("corner-squircle mx-4 mb-1 mt-1 flex h-8 items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-medium", FLAT_KEY)}
        >
          <ChevronLeft className="size-4" />
          {category.name}
        </button>
        {mine(cardRows(category.id)).map(rowOf)}
      </>
    );
  } else if (play.view === "Sender") {
    list = <SenderList rows={mine(groups.flatMap(([, rows]) => rows))} />;
  } else if (play.view === "List") {
    // Every conversation, the categories' mail included, newest first.
    const all = [...groups[0][1], ...groups[1][1], ...SHOWN.flatMap(cardRows).slice(0, 6), ...groups[2][1], ...groups[3][1]];
    list = mine(all).map(rowOf);
  } else {
    list = groups.map(([heading, rows]) =>
      mine(rows).length > 0 ? (
        <div key={heading}>
          <ListGroupHeading>{heading}</ListGroupHeading>
          {mine(rows).map(rowOf)}
        </div>
      ) : null,
    );
  }

  const showCards = play.view === "Smart" && !play.card;
  return (
    <AppWindow className="absolute inset-0 flex">
      <Rail />
      <div className="flex min-w-0 flex-1 flex-col">
        <ListHeader controls={controls} />
        {showCards && (
          <div data-note="cards" className="grid grid-cols-5 gap-4 py-4 pl-1 pr-5">
            {SHOWN.map((id) => {
              const category = CATEGORIES.find((c) => c.id === id)!;
              const plate = (
                <CardPlate className={live ? "hover:shadow-raise-1" : undefined}>
                  <CardHead category={category} />
                  <div className="flex flex-col px-1.5">
                    {CHIPS[id].map((chip) => (
                      <ChipLine key={chip.id} chip={chip} />
                    ))}
                  </div>
                </CardPlate>
              );
              return live ? (
                <button key={id} type="button" aria-label={`Open ${category.name}`} onClick={() => set({ card: id, selected: null })} className="grid text-left">
                  {plate}
                </button>
              ) : (
                <div key={id} className="grid">
                  {plate}
                </div>
              );
            })}
          </div>
        )}
        <div data-note="list" className={cn("min-h-0 flex-1 overflow-hidden pr-3", !showCards && "pt-2")}>
          {list}
        </div>
      </div>
    </AppWindow>
  );
}

/** The Sender view: one line per sender, with how many conversations they sent and the newest subject. */
function SenderList({ rows }: { rows: Row[] }) {
  const senders = new Map<string, { row: Row; count: number }>();
  for (const row of [...rows, ...SHOWN.flatMap(cardRows)]) {
    const seen = senders.get(row.from.email);
    if (seen) seen.count += row.count ?? 1;
    else senders.set(row.from.email, { row, count: row.count ?? 1 });
  }
  return (
    <>
      {Array.from(senders.values())
        .slice(0, 14)
        .map(({ row, count }) => (
          <div key={row.from.email} className="corner-squircle mx-2 flex h-10 items-center gap-2.5 rounded-xl px-3 text-[13px] hover:plate-1">
            <Avatar sender={row.from} size={26} />
            <span className="w-[200px] shrink-0 truncate font-medium">{row.from.name}</span>
            <span className="plate-3 shrink-0 rounded-[7px] px-1.5 text-[11px] font-medium leading-4 text-muted-foreground">{count}</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{row.subject}</span>
          </div>
        ))}
    </>
  );
}

/**
 * What the part in view is: one caption on a plate at the bottom of the screen, always in the same place and at a size
 * made for reading, so the eye never hunts for it. The camera keeps the part above it. It fades with the zoom.
 */
function Caption({ index, live, opacity, phone = false }: { index: number; live: boolean; opacity: MotionValue<number>; phone?: boolean }) {
  const y = useTransform(opacity, (o) => (1 - o) * 10);
  const note = index >= 0 ? NOTES[index] : null;
  const title = live ? "Your turn" : note?.title;
  const text = live ? "Switch views, change account, open a card or turn on a folder." : note?.text;
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 flex justify-center", phone ? "bottom-4 px-3" : "bottom-7 px-6")} aria-live="polite">
      {title && (
        <motion.div
          style={{ opacity, y }}
          className={cn("note-plate corner-squircle w-full text-center", phone ? "max-w-[440px] rounded-[18px] px-4 py-3.5" : "max-w-[680px] rounded-[20px] px-7 py-4")}
        >
          <div className="flex items-baseline justify-center gap-3">
            {!live && (
              <span className="text-[13px] font-medium tabular-nums text-[hsl(36_20%_74%)]">
                {index + 1} / {NOTES.length}
              </span>
            )}
            <span className={phone ? "text-[18px] font-semibold tracking-[-0.01em]" : "text-[23px] font-semibold tracking-[-0.015em]"}>{title}</span>
          </div>
          <p className={cn("mt-1 text-pretty leading-snug text-[hsl(36_24%_90%)]", phone ? "text-[15px]" : "text-[17px]")}>{text}</p>
        </motion.div>
      )}
    </div>
  );
}
