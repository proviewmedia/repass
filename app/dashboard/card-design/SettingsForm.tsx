"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check } from "lucide-react";
import { updateSettings, previewCard } from "./actions";
import SubmitButton from "./SubmitButton";
import {
  renderNextRewardMessage,
  renderPointsValue,
  renderPointsHeaderValue,
  type RewardTier,
  type PointsDisplayStyle,
} from "@/lib/wallet";
import { appleCardLayout } from "@/lib/apple-pass/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

const COLOR_PRESETS: { value: string; label: string; hex: string }[] = [
  { value: "dark", label: "Dark", hex: "#18181b" },
  { value: "blue", label: "Blue", hex: "#1d4ed8" },
  { value: "green", label: "Green", hex: "#15803d" },
  { value: "red", label: "Red", hex: "#b91c1c" },
  { value: "purple", label: "Purple", hex: "#6d28d9" },
  { value: "orange", label: "Orange", hex: "#c2410c" },
];
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

interface Props {
  initial: {
    name: string;
    programName: string;
    colorPreset: string;
    logoUrl: string | null;
    wideLogoUrl: string | null;
    iconUrl: string | null;
    thumbnailUrl: string | null;
    stripUrl: string | null;
    allowSharing: boolean;
    pointsPerAction: number;
    pointsDisplayStyle: PointsDisplayStyle;
    cardWebsiteUrl: string;
    cardPhone: string;
    cardRewardTerms: string;
    cardAddress: string;
    hasLocation: boolean;
    reviewUrl: string | null;
  };
  rewardTiers: RewardTier[];
  error?: string;
  saved?: boolean;
  previewUrl?: string;
  addressNotFound?: boolean;
}

function useImageField(initialUrl: string | null) {
  const [preview, setPreview] = useState<string | null>(initialUrl);
  const [removed, setRemoved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setRemoved(false);
      setPreview(URL.createObjectURL(file));
    }
  }

  function onRemove() {
    setRemoved(true);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return { preview, removed, inputRef, onChange, onRemove };
}

// Preview-only truncation: a real secondary field is a narrow column (~half
// the card width) and Apple's documented behavior for an overlong value is
// truncation, not wrapping (confirmed for primaryFields; flagged in the plan
// for an on-device check on secondary fields specifically). lib/wallet.ts's
// renderPointsValue still sends the full (up to 20-dot) string to the real
// pass unchanged — this only caps what the mockup *displays*, so it doesn't
// promise a grid that can't actually render that way in a single field.
const PREVIEW_STAMP_DOT_LIMIT = 8;

function previewStampDisplay(value: string): string {
  if (value.length <= PREVIEW_STAMP_DOT_LIMIT) return value;
  return value.slice(0, PREVIEW_STAMP_DOT_LIMIT) + "…";
}

function ImageField({
  label,
  hint,
  fieldName,
  removeFieldName,
  field,
}: {
  label: string;
  hint: string;
  fieldName: string;
  removeFieldName: string;
  field: ReturnType<typeof useImageField>;
}) {
  const hasImage = field.preview && !field.removed;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldName}>{label}</Label>
      <div className="flex items-center gap-3">
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={field.preview!} alt="" className="h-10 w-10 rounded-lg border border-input object-cover" />
        ) : (
          <div className="h-10 w-10 rounded-lg border border-dashed border-input bg-secondary" />
        )}
        <Button type="button" variant="ghost" size="sm" onClick={() => field.inputRef.current?.click()}>
          {hasImage ? "Change" : "Upload"}
        </Button>
        {hasImage && (
          <Button type="button" variant="ghost" size="sm" onClick={field.onRemove}>
            Remove
          </Button>
        )}
        <input
          id={fieldName}
          type="file"
          name={fieldName}
          ref={field.inputRef}
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={field.onChange}
          className="hidden"
        />
      </div>
      <p className="text-[13px] text-muted-foreground">{hint}</p>
      {field.removed && <input type="hidden" name={removeFieldName} value="1" />}
    </div>
  );
}

export default function SettingsForm({ initial, rewardTiers, error, saved, previewUrl, addressNotFound }: Props) {
  const [name, setName] = useState(initial.name);
  const [programName, setProgramName] = useState(initial.programName);
  const [pointsDisplayStyle, setPointsDisplayStyle] = useState<PointsDisplayStyle>(initial.pointsDisplayStyle);
  const isInitialPreset = COLOR_PRESETS.some((c) => c.value === initial.colorPreset);
  const [colorMode, setColorMode] = useState<"preset" | "custom">(
    !isInitialPreset && HEX_COLOR_RE.test(initial.colorPreset) ? "custom" : "preset",
  );
  const [colorPreset, setColorPreset] = useState(isInitialPreset ? initial.colorPreset : "dark");
  const [customColor, setCustomColor] = useState(
    HEX_COLOR_RE.test(initial.colorPreset) ? initial.colorPreset : "#4f46e5",
  );
  const logo = useImageField(initial.logoUrl);
  const wideLogo = useImageField(initial.wideLogoUrl);
  const icon = useImageField(initial.iconUrl);
  const thumbnail = useImageField(initial.thumbnailUrl);
  const strip = useImageField(initial.stripUrl);

  const [cardWebsiteUrl, setCardWebsiteUrl] = useState(initial.cardWebsiteUrl);
  const [cardPhone, setCardPhone] = useState(initial.cardPhone);
  const [cardRewardTerms, setCardRewardTerms] = useState(initial.cardRewardTerms);
  const [cardAddress, setCardAddress] = useState(initial.cardAddress);

  const [walletView, setWalletView] = useState<"apple" | "google">("apple");
  const [showBack, setShowBack] = useState(false);
  const [mockQr, setMockQr] = useState<string | null>(null);
  const [realQr, setRealQr] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL("PREVIEW", { margin: 1, width: 200 }).then(setMockQr);
  }, []);

  useEffect(() => {
    if (previewUrl) {
      QRCode.toDataURL(previewUrl, { margin: 1, width: 220 }).then(setRealQr);
    }
  }, [previewUrl]);

  const swatchHex =
    colorMode === "custom" ? customColor : (COLOR_PRESETS.find((c) => c.value === colorPreset) || COLOR_PRESETS[0]).hex;

  function onColorValueChange(value: string) {
    if (value === "custom") {
      setColorMode("custom");
    } else {
      setColorMode("preset");
      setColorPreset(value);
    }
  }

  const showWideOnGoogle = walletView === "google" && wideLogo.preview && !wideLogo.removed;
  const headerLogoSrc = walletView === "apple" ? logo.preview || wideLogo.preview : logo.preview;

  const PREVIEW_BALANCE = 3;
  const previewPointsValue = renderPointsValue(PREVIEW_BALANCE, rewardTiers, pointsDisplayStyle);
  const previewHeaderValue = renderPointsHeaderValue(PREVIEW_BALANCE, rewardTiers, pointsDisplayStyle);
  const previewNextReward = renderNextRewardMessage(PREVIEW_BALANCE, rewardTiers);
  // The Apple card's real layout logic, run on the form's current values.
  const appleLayout = appleCardLayout(
    {
      name: name || "Your Business",
      programName,
      rewardTiers,
      pointsDisplayStyle,
      cardDetails: {
        websiteUrl: cardWebsiteUrl,
        phone: cardPhone,
        rewardTerms: cardRewardTerms,
        address: cardAddress,
        reviewUrl: initial.reviewUrl,
      },
    },
    { id: "preview", pointsBalance: PREVIEW_BALANCE, notification: " " },
  );
  const appleUnit = appleLayout.style === "stamps" ? "stamp" : "point";
  const appleToGo = appleLayout.nextReward
    ? `${appleLayout.nextReward.pointsCost - appleLayout.balance} ${appleUnit}${appleLayout.nextReward.pointsCost - appleLayout.balance === 1 ? "" : "s"}`
    : appleLayout.rewardReady
      ? "Ask at the counter"
      : "";

  return (
    <div className="settings-layout">
      <form action={updateSettings} className="flex flex-col gap-4 sm:gap-5" encType="multipart/form-data">
        {error && <Alert variant="destructive">{error}</Alert>}
        {saved && <Alert>Saved — updated cards are pushing out to customers now.</Alert>}
        {addressNotFound && (
          <Alert variant="destructive">
            We couldn&apos;t find that address on the map, so the card won&apos;t pop up near your shop. Check the
            street, city, and state, then save again.
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Branding</CardTitle>
            <CardDescription>Your business name, card title, and color.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Business name</Label>
                <Input id="name" type="text" name="name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="programName">Program name (shown on the card)</Label>
                <Input
                  id="programName"
                  type="text"
                  name="programName"
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder={name}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Card color</Label>
              <RadioGroup value={colorMode === "custom" ? "custom" : colorPreset} onValueChange={onColorValueChange}>
                {COLOR_PRESETS.map((c) => (
                  <div key={c.value} className="flex flex-col items-center gap-1.5">
                    <RadioGroupItem
                      value={c.value}
                      id={`color-${c.value}`}
                      className="h-10 w-10 border-2 border-transparent data-[state=checked]:border-foreground"
                      style={{ backgroundColor: c.hex }}
                    >
                      <Check className="h-4 w-4 text-white" strokeWidth={3} />
                    </RadioGroupItem>
                    <Label htmlFor={`color-${c.value}`} className="cursor-pointer text-[12px] font-medium text-muted-foreground">
                      {c.label}
                    </Label>
                  </div>
                ))}
                <div className="flex flex-col items-center gap-1.5">
                  <RadioGroupItem
                    value="custom"
                    id="color-custom"
                    className="h-10 w-10 border-2 border-transparent data-[state=checked]:border-foreground"
                    style={{
                      background:
                        colorMode === "custom"
                          ? customColor
                          : "conic-gradient(from 0deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #8b5cf6, #ef4444)",
                    }}
                  >
                    <Check className="h-4 w-4 text-white" strokeWidth={3} style={{ filter: "drop-shadow(0 0 1px #0006)" }} />
                  </RadioGroupItem>
                  <Label htmlFor="color-custom" className="cursor-pointer text-[12px] font-medium text-muted-foreground">
                    Custom
                  </Label>
                </div>
              </RadioGroup>
              {colorMode === "custom" ? (
                <div className="mt-1 flex items-center gap-3">
                  <input
                    type="color"
                    name="colorPreset"
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                  />
                  <span className="font-mono text-[13px] text-muted-foreground">{customColor}</span>
                </div>
              ) : (
                <input type="hidden" name="colorPreset" value={colorPreset} />
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Card images</CardTitle>
            <CardDescription>All optional except the logo — shown across Apple &amp; Google Wallet.</CardDescription>
          </CardHeader>
          <CardContent>
            <ImageField
              label="Logo (160×160)"
              hint="Top left of the card. A PNG with a transparent background looks best."
              fieldName="logo"
              removeFieldName="removeLogo"
              field={logo}
            />
            <ImageField
              label="Wide logo (1280×400, optional)"
              hint="Replaces the round logo and name on Google Wallet with a wide wordmark."
              fieldName="wideLogo"
              removeFieldName="removeWideLogo"
              field={wideLogo}
            />
            <ImageField
              label="Thumbnail (180×180, optional)"
              hint="Shown top right of the card on Google Wallet. Apple's loyalty card style has no thumbnail."
              fieldName="thumbnail"
              removeFieldName="removeThumbnail"
              field={thumbnail}
            />
            <ImageField
              label="Banner image (1125×369, optional)"
              hint="A wide photo across the middle of the card. Keep text out of it: on Apple Wallet your customer's points or stamps sit on top of it."
              fieldName="strip"
              removeFieldName="removeStrip"
              field={strip}
            />
            <ImageField
              label="Notification icon (120×120, optional)"
              hint="Used for iOS lock-screen notifications only — not visible on the card face."
              fieldName="icon"
              removeFieldName="removeIcon"
              field={icon}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Points rule</CardTitle>
            <CardDescription>
              What earns a point. Manage rewards and their point costs on the{" "}
              <a href="/dashboard/rewards" className="underline">
                Rewards page
              </a>
              .
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2.5">
              <Checkbox id="allowSharing" name="allowSharing" value="1" defaultChecked={initial.allowSharing} />
              <Label htmlFor="allowSharing" className="cursor-pointer font-medium">
                Let customers share this card with others
              </Label>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pointsPerAction">Points per visit</Label>
              <Input
                id="pointsPerAction"
                type="number"
                name="pointsPerAction"
                defaultValue={initial.pointsPerAction}
                min={1}
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Points display</Label>
              <RadioGroup value={pointsDisplayStyle} onValueChange={(v) => setPointsDisplayStyle(v as PointsDisplayStyle)}>
                <div className="flex items-center gap-1.5">
                  <RadioGroupItem value="number" id="pointsDisplay-number" />
                  <Label htmlFor="pointsDisplay-number" className="cursor-pointer font-normal">
                    Number (e.g. &ldquo;7&rdquo;)
                  </Label>
                </div>
                <div className="flex items-center gap-1.5">
                  <RadioGroupItem value="stamps" id="pointsDisplay-stamps" />
                  <Label htmlFor="pointsDisplay-stamps" className="cursor-pointer font-normal">
                    Stamps that fill in, sized to the next reward (circles on Apple Wallet, up to 20)
                  </Label>
                </div>
              </RadioGroup>
              <input type="hidden" name="pointsDisplayStyle" value={pointsDisplayStyle} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shop details</CardTitle>
            <CardDescription>
              Shown on the back of the Apple Wallet card. All optional. With an address, iPhones can show the card on
              the lock screen when a customer is near your shop.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cardWebsiteUrl">Website</Label>
                <Input
                  id="cardWebsiteUrl"
                  type="text"
                  name="cardWebsiteUrl"
                  inputMode="url"
                  maxLength={200}
                  value={cardWebsiteUrl}
                  onChange={(e) => setCardWebsiteUrl(e.target.value)}
                  placeholder="yourshop.com"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cardPhone">Phone</Label>
                <Input
                  id="cardPhone"
                  type="tel"
                  name="cardPhone"
                  maxLength={40}
                  value={cardPhone}
                  onChange={(e) => setCardPhone(e.target.value)}
                  placeholder="(979) 555 0123"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cardAddress">Shop address</Label>
              <Input
                id="cardAddress"
                type="text"
                name="cardAddress"
                maxLength={200}
                value={cardAddress}
                onChange={(e) => setCardAddress(e.target.value)}
                placeholder="123 Main St, College Station, TX 77840"
              />
              <p className="text-[13px] text-muted-foreground">
                {initial.hasLocation && cardAddress === initial.cardAddress
                  ? "Found on the map. iPhone decides when to show the card near your shop."
                  : "We look this up on the map when you save."}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cardRewardTerms">Reward terms</Label>
              <textarea
                id="cardRewardTerms"
                name="cardRewardTerms"
                maxLength={500}
                rows={3}
                value={cardRewardTerms}
                onChange={(e) => setCardRewardTerms(e.target.value)}
                placeholder="One reward per visit. Points have no cash value."
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <p className="text-[13px] text-muted-foreground">
              Rewards and how many points each one takes are set on the{" "}
              <a href="/dashboard/rewards" className="underline">
                Rewards page
              </a>
              . {initial.reviewUrl ? "Your review link from Signage is on the back of the card too." : ""}
            </p>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
          <SubmitButton formAction={previewCard} variant="ghost" pendingText="Generating…">
            Preview on your phone
          </SubmitButton>
          {saved && (
            <Badge variant="success">
              <Check className="h-3.5 w-3.5" /> Saved
            </Badge>
          )}
        </div>

        {realQr && (
          <div className="phone-preview">
            <span className="auth-sub">Scan with your phone — this is the real card, not a mockup:</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={realQr} alt="Scan to preview on your phone" width={160} height={160} />
          </div>
        )}
      </form>

      <div className="card-preview-wrap">
        <span className="auth-sub" style={{ marginBottom: 10, display: "block" }}>
          Live preview (close approximation — use &ldquo;Preview on your phone&rdquo; for the exact card)
        </span>

        <div className="card-preview-toggle">
          <button
            type="button"
            className={walletView === "apple" ? "active" : ""}
            onClick={() => setWalletView("apple")}
          >
            Apple
          </button>
          <button
            type="button"
            className={walletView === "google" ? "active" : ""}
            onClick={() => setWalletView("google")}
          >
            Google
          </button>
        </div>

        <div className="card-preview" style={{ background: swatchHex }}>
          {!showBack ? (
            <>
              <div className="card-preview-head">
                <div className="card-preview-head-left">
                  {showWideOnGoogle ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={wideLogo.preview!} alt="Wide logo" className="card-preview-wide-logo" />
                  ) : (
                    <>
                      {headerLogoSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={headerLogoSrc} alt="Logo" className="card-preview-logo" />
                      ) : (
                        <div className="card-preview-logo card-preview-logo--placeholder">
                          {(name || "?").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span>{name || "Your Business"}</span>
                    </>
                  )}
                </div>
                <div className="card-preview-header-field">
                  {walletView === "apple" && appleLayout.stamps ? (
                    <>
                      <span className="card-preview-label">STAMPS</span>
                      <span>
                        {appleLayout.stamps.filled}/{appleLayout.stamps.total}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="card-preview-label">POINTS</span>
                      <span>{walletView === "apple" ? appleLayout.balance : previewHeaderValue}</span>
                    </>
                  )}
                </div>
              </div>

              {walletView === "apple" ? (
                <>
                  <div className="card-preview-strip-zone">
                    {strip.preview && !strip.removed && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={strip.preview} alt="Banner" className="card-preview-strip" />
                    )}
                    {appleLayout.stamps ? (
                      <div
                        className="card-preview-stamps"
                        style={{
                          gridTemplateColumns: `repeat(${Math.ceil(appleLayout.stamps.total / (appleLayout.stamps.total > 10 ? 2 : 1))}, 22px)`,
                        }}
                      >
                        {Array.from({ length: appleLayout.stamps.total }, (_, i) => (
                          <span
                            key={i}
                            className={`card-preview-stamp${i < appleLayout.stamps!.filled ? " card-preview-stamp--filled" : ""}`}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="card-preview-balance">
                        <span className="card-preview-label">POINTS</span>
                        <span>{appleLayout.balance}</span>
                      </div>
                    )}
                  </div>

                  <div className="card-preview-fields-row">
                    {appleLayout.nextReward || appleLayout.rewardReady ? (
                      <>
                        <div className="card-preview-field card-preview-field--text">
                          <span className="card-preview-label">{appleLayout.nextReward ? "NEXT REWARD" : "REWARD"}</span>
                          <span>{appleLayout.nextReward ? appleLayout.nextReward.label : "Ready to redeem"}</span>
                        </div>
                        <div className="card-preview-field card-preview-field--right card-preview-field--text">
                          <span className="card-preview-label">TO GO</span>
                          <span>{appleToGo}</span>
                        </div>
                      </>
                    ) : (
                      <div className="card-preview-field card-preview-field--text">
                        <span className="card-preview-label">PROGRAM</span>
                        <span>{appleLayout.programName}</span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                <div className="card-preview-strip-zone">
                  {strip.preview && !strip.removed && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={strip.preview} alt="Banner" className="card-preview-strip" />
                  )}
                  <div className="card-preview-title">{programName || name || "Your Program"}</div>
                </div>

                <div className="card-preview-fields-row">
                  <div className="card-preview-field">
                    <span className="card-preview-label">POINTS</span>
                    <span>{pointsDisplayStyle === "stamps" ? previewStampDisplay(previewPointsValue) : previewPointsValue}</span>
                  </div>
                  <div className="card-preview-field card-preview-field--right card-preview-field--text">
                    <span className="card-preview-label">NEXT REWARD</span>
                    <span>{previewNextReward}</span>
                  </div>
                </div>

                </>
              )}

              <div className="card-preview-qr-wrap">
                {mockQr && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mockQr} alt="QR code" className="card-preview-qr" />
                )}
                {walletView === "google" && <div className="card-preview-caption">PREVIEW-0000</div>}
              </div>

              {walletView === "apple" && (
                <div className="card-preview-footer">
                  <span className="card-preview-footer-icon" />
                  <span>{name || "Your Business"}</span>
                </div>
              )}

              {walletView === "google" && thumbnail.preview && !thumbnail.removed && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbnail.preview} alt="Thumbnail" className="card-preview-thumbnail" />
              )}
            </>
          ) : (
            <div className="card-preview-back">
              <div className="card-preview-back-field">
                <span className="card-preview-label">Notifications</span>
                <span>(blank until a reward fires)</span>
              </div>
              <div className="card-preview-back-field">
                <span className="card-preview-label">Next reward</span>
                <span>{walletView === "apple" ? (appleLayout.nextReward ? `${appleLayout.nextReward.pointsCost - appleLayout.balance} more ${appleUnit}${appleLayout.nextReward.pointsCost - appleLayout.balance === 1 ? "" : "s"} to ${appleLayout.nextReward.label}` : appleLayout.rewardReady ? "You have a reward ready to redeem" : "") : previewNextReward}</span>
              </div>
              {walletView === "apple" && (
                <>
                  <div className="card-preview-back-field">
                    <span className="card-preview-label">Program</span>
                    <span>{appleLayout.programName}</span>
                  </div>
                  {appleLayout.rewards.length > 0 && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Rewards</span>
                      <span style={{ whiteSpace: "pre-line" }}>
                        {appleLayout.rewards
                          .map((r) => `${r.label}: ${r.pointsCost} ${appleUnit}${r.pointsCost === 1 ? "" : "s"}`)
                          .join("\n")}
                      </span>
                    </div>
                  )}
                  {appleLayout.rewardTerms && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Terms</span>
                      <span>{appleLayout.rewardTerms}</span>
                    </div>
                  )}
                  {appleLayout.address && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Address</span>
                      <span>{appleLayout.address}</span>
                    </div>
                  )}
                  {appleLayout.phone && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Phone</span>
                      <span>{appleLayout.phone}</span>
                    </div>
                  )}
                  {appleLayout.websiteUrl && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Website</span>
                      <span>{appleLayout.websiteUrl}</span>
                    </div>
                  )}
                  {appleLayout.reviewUrl && (
                    <div className="card-preview-back-field">
                      <span className="card-preview-label">Leave us a review</span>
                      <span>{appleLayout.reviewUrl}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="card-preview-flip"
          onClick={() => setShowBack(!showBack)}
        >
          {showBack ? "Show front" : "Show back of card"}
        </Button>
      </div>
    </div>
  );
}
