"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/app/lib/analytics";
import { useTheme } from "next-themes";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { Sheet } from "@/app/components/ds/Sheet";
import { Button } from "@/app/components/ds/Button";
import { LoadError } from "@/app/components/ds/LoadError";
import { ActionLabel, useAction } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
import { UserAvatar } from "@/app/components/ds/UserAvatar";
import { PatternAvatar, PATTERN_COUNT, patternFor } from "@/app/components/ds/PatternAvatar";
import { hasFedCM, loadGsi } from "@/app/components/ds/GoogleSignIn";
import { CodeInput, CODE_LENGTH } from "@/app/components/ds/EmailCode";
import {
  addPassword,
  changePassword,
  codeError,
  sendPasswordCode,
  errorMessage,
  getEmailPrefs,
  googleFedcmConfig,
  linkGoogle,
  setEmailPrefs,
  updateProfile,
  type Profile,
  type ProfilePatch,
} from "@/app/lib/api";
import { refreshProfile, saveProfile, useProfile } from "@/app/lib/profile";
import { cn } from "@/app/lib/utils";
import { Connections } from "./Connections";
import { About } from "./About";
import { Group, Row, ROW } from "./Rows";
import { InstallSetting } from "@/app/components/pwa/InstallPrompt";
import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from "@/app/lib/haptics";

const sha256 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const input =
  "w-full h-12 rounded-full bg-muted text-[15px] outline-none placeholder:text-muted-foreground focus:bg-background focus:ring-2 focus:ring-brand/40 transition";

/** A text setting: label, a field with Save inside it, and an optional line of help. Fixed height. */
function TextSetting({
  id,
  label,
  value,
  prefix,
  help,
  disabled,
  maxLength,
  onSave,
}: {
  id: string;
  label: string;
  value: string;
  prefix?: string;
  help?: string;
  disabled?: boolean;
  maxLength: number;
  /** Resolves to true once it's saved. */
  onSave: (v: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(value);
  const action = useAction();
  const saving = action.phase !== "idle";
  useEffect(() => setDraft(value), [value]);
  const changed = draft.trim() !== value && draft.trim() !== "";
  return (
    <form
      className="py-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!changed || saving) return;
        action.run(() => onSave(draft.trim()));
      }}
    >
      <label htmlFor={id} className="block text-[15px] font-medium mb-2">
        {label}
      </label>
      {/* One rounded field holding the prefix, the text and Save side by side. No absolute
          positioning: Button's tap-target class sets position: relative, which would win. */}
      <div
        className={cn(
          "flex items-center h-12 rounded-full bg-muted pr-1.5 transition focus-within:bg-background focus-within:ring-2 focus-within:ring-brand/40",
          disabled && "opacity-60",
        )}
      >
        {prefix && (
          <span aria-hidden className="pl-5 text-[15px] text-muted-foreground select-none">
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={id}
          value={draft}
          maxLength={maxLength}
          disabled={disabled}
          autoComplete="off"
          autoCapitalize={prefix ? "none" : "words"}
          spellCheck={false}
          onChange={(e) => setDraft(prefix ? e.target.value.replace(/^@/, "").toLowerCase() : e.target.value)}
          className={cn(
            "min-w-0 flex-1 h-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground",
            prefix ? "pl-0.5" : "pl-5",
            "pr-3",
          )}
        />
        <Button type="submit" size="sm" disabled={!changed} className="shrink-0" {...action.buttonProps}>
          <ActionLabel phase={action.phase}>Save</ActionLabel>
        </Button>
      </div>
      {help && <p className="mt-2 h-5 text-sm text-muted-foreground truncate">{help}</p>}
    </form>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn("hit relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-foreground/15")}
    >
      <span
        className={cn("absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform", on && "translate-x-5")}
        style={{ transitionDuration: "200ms" }}
      />
    </button>
  );
}

/**
 * Product update emails. Its own request, so the rest of Settings never waits on it; the
 * switch fades in once the choice is read, and the row keeps its height either way.
 */
function EmailUpdates() {
  const [on, setOn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    getEmailPrefs()
      .then((p) => live && setOn(p.productUpdates))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  return (
    <Row label="Product update emails" value={failed ? "Didn't load" : undefined}>
      {!failed && (
        <span className={cn("transition-opacity", on == null && "opacity-0 pointer-events-none")}>
          <Switch
            label="Product update emails"
            on={!!on}
            onChange={async (v) => {
              const before = on;
              setOn(v);
              try {
                setOn((await setEmailPrefs(v)).productUpdates);
                track("email-updates", { on: v ? "yes" : "no", from: "settings" });
              } catch (err) {
                setOn(before);
                toast.error({ title: "That didn't save", description: errorMessage(err, "Try again in a moment") });
              }
            }}
          />
        </span>
      )}
    </Row>
  );
}

/**
 * Settings kept on this phone, not the account. Shown wherever the main pointer is a finger,
 * from the first paint so nothing below it moves; the switch fades in once the saved choice
 * has been read.
 */
function ThisDevice() {
  const [buzz, setBuzz] = useState<boolean | null>(null);
  useEffect(() => setBuzz(hapticsSupported() ? hapticsEnabled() : null), []);
  return (
    <div className="hidden [@media(pointer:coarse)]:block">
      <Group title="This device">
        <Row label="Home screen app">
          <InstallSetting />
        </Row>
        <Row label="Vibration">
          <span className={cn("transition-opacity", buzz == null && "opacity-0 pointer-events-none")}>
            <Switch
              label="Vibration"
              on={!!buzz}
              onChange={(v) => {
                setHapticsEnabled(v);
                setBuzz(v);
                if (v) haptic("select");
              }}
            />
          </span>
        </Row>
      </Group>
    </div>
  );
}

/** Google's own button, wired to link the chosen Google account to this one. */
function LinkGoogle({ onLinked }: { onLinked: (p: Profile) => void }) {
  const slot = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [{ clientId, nonce }, gsi] = await Promise.all([googleFedcmConfig(), loadGsi()]);
        if (!live || !slot.current) return;
        gsi.accounts.id.initialize({
          client_id: clientId,
          nonce,
          context: "use",
          use_fedcm_for_button: true,
          callback: async ({ credential }: { credential?: string }) => {
            if (!credential) return;
            try {
              onLinked(await linkGoogle(credential, nonce));
              track("google-link");
              toast.success({ title: "Google linked" });
            } catch (err) {
              toast.error({ title: "Couldn't link Google", description: errorMessage(err, "Try again in a moment") });
              setAttempt((n) => n + 1);
            }
          },
        });
        slot.current.replaceChildren();
        gsi.accounts.id.renderButton(slot.current, {
          type: "standard",
          theme: resolvedTheme === "light" ? "outline" : "filled_black",
          size: "medium",
          shape: "pill",
          text: "continue_with",
        });
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [resolvedTheme, attempt, onLinked]);
  if (failed) return <span className="text-sm text-muted-foreground">Not available right now</span>;
  // The space is held so the row doesn't change height when Google's button appears.
  return <div ref={slot} className="h-10 min-w-[120px] flex items-center justify-end" />;
}

const noSubscribe = () => () => {};

function AddPassword({ onAdded }: { onAdded: (p: Profile) => void }) {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const action = useAction({ hold: 700 });
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 8) return toast.error({ title: "Password too short", description: "Use at least 8 characters" });
        if (pw !== again) return toast.error({ title: "Passwords don't match" });
        let added: Profile | null = null;
        // The tick shows on Save, then the sheet closes and the row reads Set.
        action.run(
          async () => {
            try {
              added = await addPassword(await sha256(pw));
              track("password-add");
              return true;
            } catch (err) {
              toast.error({ title: "Couldn't add the password", description: errorMessage(err, "Try again in a moment") });
              return false;
            }
          },
          () => added && onAdded(added)
        );
      }}
    >
      <input type="password" autoComplete="new-password" placeholder="At least 8 characters" aria-label="New password" value={pw} onChange={(e) => setPw(e.target.value)} className={cn(input, "px-5")} />
      <input type="password" autoComplete="new-password" placeholder="Type it again" aria-label="Type the password again" value={again} onChange={(e) => setAgain(e.target.value)} className={cn(input, "px-5")} />
      <Button type="submit" size="lg" {...action.buttonProps}>
        <ActionLabel phase={action.phase}>Save</ActionLabel>
      </Button>
    </form>
  );
}

function SettingsSkeleton() {
  // The same rows and heights as the loaded page, so nothing moves when it fills in.
  const line = (w: string) => <Skeleton className={cn("h-3.5", w)} />;
  return (
    <div className="space-y-10" aria-hidden>
      <div className="flex items-center gap-4 h-14">
        <div className="h-14 w-14 rounded-full bg-muted animate-pulse" />
        <div className="flex flex-1 flex-col gap-2">{line("w-32")}{line("w-48")}</div>
        <Skeleton className="h-9 w-16" />
      </div>
      <section>
        <Skeleton className="h-6 w-24 mb-1" />
        <div className="divide-y divide-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn("flex items-center justify-between", ROW)}>
              {line("w-28")}
              {line("w-12")}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SettingsInner() {
  const saved = useProfile();
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setLoaded(false);
    // The first load shares the fetch useProfile starts; Try again fetches afresh.
    refreshProfile(attempt > 0).then(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [attempt]);

  const profile = saved === "pending" ? null : saved;

  // Only your own details depend on the profile. Apps and agents and About load on their
  // own, so a failed profile request shows its retry here and leaves the rest working.
  return (
    <div className="space-y-10">
      {profile ? (
        <ProfileSettings profile={profile} />
      ) : loaded ? (
        <LoadError what="your profile" onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <SettingsSkeleton />
      )}
      <Connections />
      <ThisDevice />
      <About />
    </div>
  );
}

/** The picture: Photo or Avatar when they have a Google photo, and the ten patterns to pick from. */
function PicturePicker({ profile, save }: { profile: Profile; save: (patch: ProfilePatch) => Promise<boolean> }) {
  // The pick shows at once; it goes back if the save fails.
  const [picking, setPicking] = useState<number | null>(null);
  const usesPhoto = profile.avatar === "photo" && !!profile.photoUrl;
  const current = picking ?? profile.pattern ?? patternFor(profile.handle);
  const pick = async (i: number) => {
    setPicking(i);
    await save({ pattern: i });
    setPicking(null);
  };
  return (
    <div className="pb-4">
      <div className="flex items-center justify-between gap-4">
        <UserAvatar profile={picking === null ? profile : { ...profile, avatar: "initials", pattern: picking }} size={56} />
        {profile.photoUrl && (
          <Segmented
            look="solid"
            label="Picture"
            value={picking === null ? profile.avatar : "initials"}
            onChange={(v) => save({ avatar: v })}
            options={[
              { value: "photo", label: "Photo" },
              { value: "initials", label: "Avatar" },
            ]}
          />
        )}
      </div>
      <div role="radiogroup" aria-label="Avatar" className="mt-5 grid grid-cols-5 justify-between gap-y-3">
        {Array.from({ length: PATTERN_COUNT }, (_, i) => {
          const on = !usesPhoto || picking !== null ? current === i : false;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`Pattern ${i + 1}`}
              onClick={() => pick(i)}
              className={cn(
                "size-12 justify-self-center rounded-full transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover",
                on && "ring-2 ring-brand ring-offset-2 ring-offset-popover",
              )}
            >
              <PatternAvatar index={i} size={48} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Changing a password takes a code sent to the account's email, so a signed-in phone left
 * open can't lock someone out, and someone who forgot theirs can set a new one.
 */
function ChangePassword({ email, onChanged }: { email: string; onChanged: (p: Profile) => void }) {
  const [sent, setSent] = useState<{ challenge: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const action = useAction({ hold: 700 });

  if (!sent) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">We&apos;ll email a code to {email}.</p>
        <Button
          size="lg"
          aria-busy={sending || undefined}
          data-acting={sending || undefined}
          onClick={async () => {
            setSending(true);
            try {
              const r = await sendPasswordCode();
              setSent(r);
              track("code-sent", { purpose: "password" });
            } catch (err) {
              const e = codeError(err);
              toast.error(
                e.status === 429
                  ? { title: "Too many codes", description: "Wait a little, then ask again" }
                  : { title: "Couldn't send the code", description: errorMessage(err, "Try again in a moment") }
              );
              track("code-failed", { purpose: "password", reason: e.status === 429 ? "rate-limit" : "error" });
            } finally {
              setSending(false);
            }
          }}
        >
          <ActionLabel phase={sending ? "busy" : "idle"}>Email me a code</ActionLabel>
        </Button>
      </div>
    );
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (code.length !== CODE_LENGTH) return toast.error({ title: "Enter the six-digit code" });
        if (pw.length < 8) return toast.error({ title: "Password too short", description: "Use at least 8 characters" });
        if (pw !== again) return toast.error({ title: "Passwords don't match" });
        let changed: Profile | null = null;
        action.run(
          async () => {
            try {
              changed = await changePassword(sent.challenge, code, await sha256(pw));
              track("password-change");
              return true;
            } catch (err) {
              const r = codeError(err);
              if (r.reason === "expired" || r.reason === "too-many") {
                toast.error({ title: r.reason === "expired" ? "That code has expired" : "Too many tries", description: "Ask for a new code" });
                setSent(null);
              } else if (r.reason === "wrong") {
                toast.error({ title: "That code isn't right" });
              } else {
                toast.error({ title: "Couldn't change the password", description: errorMessage(err, "Try again in a moment") });
              }
              track("code-failed", { purpose: "password", reason: r.reason ?? "error" });
              setCode("");
              return false;
            }
          },
          () => changed && onChanged(changed)
        );
      }}
    >
      <p className="text-sm text-muted-foreground">Enter the code we sent to {email}.</p>
      <CodeInput id="password-code" value={code} onChange={setCode} autoFocus />
      <input type="password" autoComplete="new-password" placeholder="New password, at least 8 characters" aria-label="New password" value={pw} onChange={(e) => setPw(e.target.value)} className={cn(input, "px-5 mt-2")} />
      <input type="password" autoComplete="new-password" placeholder="Type it again" aria-label="Type the password again" value={again} onChange={(e) => setAgain(e.target.value)} className={cn(input, "px-5")} />
      <Button type="submit" size="lg" {...action.buttonProps}>
        <ActionLabel phase={action.phase}>Save</ActionLabel>
      </Button>
    </form>
  );
}

function ProfileSettings({ profile }: { profile: Profile }) {
  const fedcm = useSyncExternalStore(noSubscribe, hasFedCM, () => false);
  const [sheet, setSheet] = useState<"profile" | "password" | "change-password" | null>(null);

  // Saves show on the control itself (a tick on Save, the switch or picture changing), so
  // only a failure gets a toast.
  const save = async (patch: ProfilePatch): Promise<boolean> => {
    try {
      saveProfile(await updateProfile(patch));
      // Which settings changed, never what they were changed to.
      track("profile-save", { fields: Object.keys(patch).sort().join(",") });
      return true;
    } catch (err) {
      toast.error({ title: "That didn't save", description: errorMessage(err, "Try again in a moment") });
      return false;
    }
  };

  const handleHelp = profile.handleChangeableFrom
    ? `You can change it again on ${day(profile.handleChangeableFrom)}.`
    : "You can change it once every 30 days.";

  return (
    <>
      <section className="flex items-center gap-4 h-14">
        <UserAvatar profile={profile} size={56} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold truncate">{profile.displayName}</p>
          <p className="text-sm text-muted-foreground truncate">
            @{profile.handle} · {profile.email}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setSheet("profile")}>
          Edit
        </Button>
      </section>

      <Group title="Account">
        <Row label="Password">
          {profile.signIn.password ? (
            <Button size="sm" variant="secondary" onClick={() => setSheet("change-password")}>
              Change
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setSheet("password")}>
              Add
            </Button>
          )}
        </Row>
        <Row
          label="Google"
          value={profile.signIn.google ? "Linked" : fedcm ? undefined : "Sign in with Google to link"}
        >
          {!profile.signIn.google && fedcm && <LinkGoogle onLinked={saveProfile} />}
        </Row>
        <Row label="Hide me from leaderboards">
          <Switch
            label="Hide me from leaderboards"
            on={profile.hideFromLeaderboards}
            onChange={(v) => save({ hideFromLeaderboards: v })}
          />
        </Row>
        <EmailUpdates />
      </Group>

      <Sheet open={sheet === "profile"} onClose={() => setSheet(null)} title="Edit profile">
        <div className="divide-y divide-border">
          <PicturePicker profile={profile} save={save} />
          <TextSetting
            id="displayName"
            label="Name"
            value={profile.displayName}
            maxLength={50}
            onSave={(v) => save({ displayName: v })}
          />
          <TextSetting
            id="handle"
            label="Handle"
            prefix="@"
            value={profile.handle}
            maxLength={32}
            disabled={!!profile.handleChangeableFrom}
            help={handleHelp}
            onSave={(v) => save({ handle: v })}
          />
          <div className="pt-4">
            <p className="text-[15px] font-medium">Email</p>
            <p className="text-sm text-muted-foreground truncate">{profile.email}</p>
          </div>
        </div>
      </Sheet>

      <Sheet open={sheet === "change-password"} onClose={() => setSheet(null)} title="Change password">
        {sheet === "change-password" && (
          <ChangePassword
            email={profile.email}
            onChanged={(p) => {
              saveProfile(p);
              setSheet(null);
              toast.success({ title: "Password changed" });
            }}
          />
        )}
      </Sheet>

      <Sheet open={sheet === "password"} onClose={() => setSheet(null)} title="Add a password">
        <AddPassword
          onAdded={(p) => {
            saveProfile(p);
            setSheet(null);
          }}
        />
      </Sheet>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Page className="max-w-xl">
      <PageTitle>Settings</PageTitle>
      <RequireLogin>
        <SettingsInner />
      </RequireLogin>
    </Page>
  );
}
