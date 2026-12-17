"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRightLeft,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  FileLock2,
  Fingerprint,
  Layers,
  Lock,
  Megaphone,
  MessageCircle,
  Plus,
  QrCode,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  Vote
} from "lucide-react";
import type {
  CreateSpaceInviteResponse,
  EvidenceRecordDto,
  SpaceDetailResponse,
  SpaceMemberDto,
  SpacePostDto,
  SpacePostType,
  SpaceSummaryDto,
  SpaceType,
  WhistleblowCaseStatus
} from "@cifrate/shared";
import { LanguageToggle } from "@/components/LanguageToggle";
import { QrCodeBox } from "@/components/QrCodeBox";
import { QuickExitBar } from "@/components/QuickExitBar";
import { SpaceAlertsPanel } from "@/components/SpaceAlertsPanel";
import { VaultNav } from "@/components/VaultNav";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { clearEphemeralSession } from "@/lib/session";

const TEMPLATE_META: Record<
  SpaceType,
  {
    label: string;
    subtitle: string;
    badgeClass: string;
    defaultReusable: boolean;
  }
> = {
  PROTECTION: {
    label: "Protección",
    subtitle: "Máx. 5 guardianas · Enlace 1 uso",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/30",
    defaultReusable: false
  },
  FAMILY: {
    label: "Familia / Amigos",
    subtitle: "Máx. 15 miembros · Check-ins",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    defaultReusable: false
  },
  NEIGHBORS: {
    label: "Vecinos / Comunidad",
    subtitle: "Máx. 100 vecinos · QR grupal + Alertas",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/30",
    defaultReusable: true
  },
  CLUB_DAO: {
    label: "Club / DAO",
    subtitle: "Máx. 250 socios · QR + Actas + Votos",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    defaultReusable: true
  },
  ENTERPRISE: {
    label: "Empresas / Cumplimiento",
    subtitle: "Máx. 500 · Denuncias + Terreno + Actas",
    badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
    defaultReusable: true
  }
};

function SpacesContent() {
  const router = useRouter();
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const initialSpaceId = searchParams.get("id") ?? "";
  const initialTabParam = searchParams.get("tab");
  const initialTab =
    initialTabParam === "activity" ||
    initialTabParam === "members" ||
    initialTabParam === "settings"
      ? initialTabParam
      : "alerts";

  const [spaces, setSpaces] = useState<SpaceSummaryDto[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialSpaceId);
  const [activeTab, setActiveTab] = useState<
    "alerts" | "activity" | "members" | "settings"
  >(initialTab);
  const [postCreationSpaceId, setPostCreationSpaceId] = useState<string | null>(
    null
  );
  const [evidences, setEvidences] = useState<EvidenceRecordDto[]>([]);
  const [detail, setDetail] = useState<SpaceDetailResponse | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Crear nuevo espacio
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newType, setNewType] = useState<SpaceType>("ENTERPRISE");

  // Invitación & QR
  const [inviteMaxUses, setInviteMaxUses] = useState<number>(25);
  const [latestInvite, setLatestInvite] =
    useState<CreateSpaceInviteResponse | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Publicación en feed
  const [postType, setPostType] = useState<SpacePostType>("ANNOUNCEMENT");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postEvidenceId, setPostEvidenceId] = useState("");
  const [pollOptionsText, setPollOptionsText] = useState("A favor\nEn contra");
  const [isAnonymous, setIsAnonymous] = useState(true);

  // Administración OWNER
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editMaxMembers, setEditMaxMembers] = useState<number>(15);
  const [transferTargetId, setTransferTargetId] = useState("");
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(false);

  // Bandeja de Casos WHISTLEBLOW
  const [openCaseId, setOpenCaseId] = useState<string | null>(null);
  const [caseStatusDraft, setCaseStatusDraft] =
    useState<WhistleblowCaseStatus>("IN_REVIEW");
  const [caseNoteDraft, setCaseNoteDraft] = useState("");

  // Buscador de Miembros
  const [memberQuery, setMemberQuery] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState<
    "ALL" | "ADMINS" | "MEMBERS"
  >("ALL");

  const loadSpaces = useCallback(
    async (preferId?: string) => {
      setLoadingList(true);
      try {
        const res = await apiClient.listSpaces();
        setSpaces(res.spaces);
        const target =
          preferId ||
          (selectedId && res.spaces.some((s) => s.id === selectedId)
            ? selectedId
            : res.spaces[0]?.id ?? "");
        setSelectedId(target);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Sesión expirada";
        if (
          msg.toLowerCase().includes("sesión") ||
          msg.toLowerCase().includes("autentic")
        ) {
          clearEphemeralSession();
          router.replace("/");
          return;
        }
        setError(msg);
      } finally {
        setLoadingList(false);
      }
    },
    [router, selectedId]
  );

  const loadDetail = useCallback(async (spaceId: string) => {
    if (!spaceId) {
      setDetail(null);
      return;
    }
    try {
      const res = await apiClient.getSpaceDetail(spaceId);
      setDetail(res);
      setEditName(res.space.name);
      setEditDesc(res.space.description ?? "");
      setEditMaxMembers(res.space.maxMembers);
      setDeleteConfirmStep(false);
      setOpenCaseId(null);
      const t = res.space.type;
      setPostType(
        t === "FAMILY"
          ? "CHECKIN"
          : t === "NEIGHBORS"
            ? "COMMUNITY_ALERT"
            : t === "CLUB_DAO"
              ? "MINUTES"
              : t === "ENTERPRISE"
                ? "WHISTLEBLOW"
                : "ANNOUNCEMENT"
      );
      setInviteMaxUses(TEMPLATE_META[t].defaultReusable ? 50 : 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo cargar el espacio"
      );
    }
  }, []);

  useEffect(() => {
    void loadSpaces(initialSpaceId || undefined);
    void apiClient
      .listEvidence()
      .then((res) => setEvidences(res.evidences))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setLatestInvite(null);
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  async function handleCreateSpace(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.createSpace({
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        type: newType
      });
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      setPostCreationSpaceId(created.id);
      setActiveTab("alerts");
      setFeedback(
        `Espacio "${created.name}" registrado. Ahora configura sus alertas recomendadas.`
      );
      await loadSpaces(created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear el espacio"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInvite() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const isReusable = TEMPLATE_META[detail.space.type].defaultReusable;
      const inv = await apiClient.createSpaceInvite(detail.space.id, {
        maxUses: isReusable ? inviteMaxUses : 1,
        expiresInHours: isReusable ? 168 : 24
      });
      setLatestInvite(inv);
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo generar invitación"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickFamilyCheckin() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.createSpacePost(detail.space.id, {
        type: "CHECKIN",
        title: "Llegué bien",
        body:
          detail.space.type === "ENTERPRISE"
            ? "Check-in de seguridad en terreno confirmado."
            : "Confirmación rápida de bienestar en el grupo familiar."
      });
      setFeedback("Check-in enviado al espacio.");
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error enviando check-in");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const pollOptions =
        postType === "POLL"
          ? pollOptionsText
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
          : undefined;

      const created = await apiClient.createSpacePost(detail.space.id, {
        type: postType,
        title: postTitle.trim(),
        body: postBody.trim(),
        pollOptions,
        isAnonymous: postType === "WHISTLEBLOW" ? isAnonymous : false,
        evidenceRecordId: postEvidenceId || undefined
      });
      setPostTitle("");
      setPostBody("");
      setPostEvidenceId("");
      if (postType === "WHISTLEBLOW") {
        setFeedback(
          `Denuncia confidencial sellada en TEE (${created.merkleRoot?.slice(0, 14) ?? created.t3ReceiptId ?? "OK"}...). Solo Comité/RRHH y Admins pueden revisarla.`
        );
      } else {
        setFeedback("Publicación registrada en el espacio.");
      }
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo publicar en el espacio"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleVote(postId: string, option: string) {
    if (!detail) return;
    setError(null);
    try {
      await apiClient.voteSpacePost(detail.space.id, postId, { option });
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar voto");
    }
  }

  async function handleToggleRole(member: SpaceMemberDto) {
    if (!detail) return;
    setError(null);
    const nextRole = member.role === "ADMIN" ? "MEMBER" : "ADMIN";
    try {
      await apiClient.updateSpaceMemberRole(detail.space.id, member.id, {
        role: nextRole
      });
      setFeedback(
        `${member.aliasLabel} ahora tiene rol ${nextRole === "ADMIN" ? "ADMIN" : "MIEMBRO"}.`
      );
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar el rol"
      );
    }
  }

  async function handleRevokeMember(memberId: string) {
    if (!detail) return;
    setError(null);
    try {
      await apiClient.revokeSpaceMember(detail.space.id, memberId);
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo revocar al miembro"
      );
    }
  }

  async function handleSaveSpaceSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiClient.updateSpace(detail.space.id, {
        name: editName.trim(),
        description: editDesc.trim() ? editDesc.trim() : null,
        maxMembers: editMaxMembers
      });
      setFeedback(`Configuración de "${updated.name}" guardada.`);
      await Promise.all([
        loadSpaces(detail.space.id),
        loadDetail(detail.space.id)
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar el espacio"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleTransferOwner() {
    if (!detail || !transferTargetId) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.transferSpaceOwner(detail.space.id, {
        targetMemberId: transferTargetId
      });
      setTransferTargetId("");
      setActiveTab("alerts");
      setFeedback("Propiedad (OWNER) transferida correctamente.");
      await Promise.all([
        loadSpaces(detail.space.id),
        loadDetail(detail.space.id)
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo transferir la propiedad"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSpace() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.deleteSpace(detail.space.id);
      setActiveTab("alerts");
      setDeleteConfirmStep(false);
      setDetail(null);
      setSelectedId("");
      setFeedback("Espacio eliminado permanentemente.");
      await loadSpaces();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar el espacio"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.revokeSpaceInvite(detail.space.id, inviteId);
      setFeedback("Invitación / QR revocado.");
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo revocar la invitación"
      );
    } finally {
      setBusy(false);
    }
  }

  function handleOpenCaseEditor(post: SpacePostDto) {
    if (openCaseId === post.id) {
      setOpenCaseId(null);
      return;
    }
    setOpenCaseId(post.id);
    setCaseStatusDraft(post.caseStatus ?? "RECEIVED");
    setCaseNoteDraft(post.resolutionNote ?? "");
  }

  async function handleSaveCase(postId: string) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.updateWhistleblowCase(detail.space.id, postId, {
        caseStatus: caseStatusDraft,
        resolutionNote: caseNoteDraft.trim() || undefined
      });
      setOpenCaseId(null);
      setFeedback("Estado del caso confidencial sellado en TEE.");
      await loadDetail(detail.space.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar el caso"
      );
    } finally {
      setBusy(false);
    }
  }

  function getInviteFullUrl(invite: CreateSpaceInviteResponse): string {
    if (typeof window === "undefined") return invite.invitePath;
    return `${window.location.origin}${invite.invitePath}`;
  }

  async function handleCopyInvite() {
    if (!latestInvite || typeof window === "undefined") return;
    await navigator.clipboard.writeText(getInviteFullUrl(latestInvite));
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  }

  const isOwner = detail?.space.myRole === "OWNER";
  const isAdmin =
    detail?.space.myRole === "OWNER" || detail?.space.myRole === "ADMIN";
  const activeSpaceType = detail?.space.type;
  const canAuthorPost =
    detail &&
    (isAdmin ||
      activeSpaceType === "FAMILY" ||
      activeSpaceType === "NEIGHBORS" ||
      activeSpaceType === "ENTERPRISE");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <QuickExitBar />

      <main className="mx-auto max-w-md space-y-4 px-4 pb-24 pt-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/vault"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-white">
                {t("Ecosistema · Mis Espacios", "Ecosystem · My Spaces")}
              </h1>
              <p className="text-xs text-slate-400">
                {t(
                  "Protección, Familia, Vecinos, Clubes/DAOs y Empresas",
                  "Protection, Family, Neighbors, Clubs/DAOs & Enterprise"
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <LanguageToggle variant="dark" />
            <button
              type="button"
              onClick={() => setCreateOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
            >
              <Plus className="h-3.5 w-3.5" /> {t("Nuevo", "New")}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {feedback && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{feedback}</span>
          </div>
        )}

        {createOpen && (
          <form
            onSubmit={(e) => void handleCreateSpace(e)}
            className="space-y-3 rounded-2xl border border-teal-500/40 bg-slate-900 p-4"
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
              Crear nuevo Espacio Soberano (con DID propio)
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TEMPLATE_META) as SpaceType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewType(t)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    newType === t
                      ? "border-teal-400 bg-teal-950/50"
                      : "border-slate-800 bg-slate-950 hover:border-slate-700"
                  }`}
                >
                  <span className="block text-xs font-bold text-white">
                    {TEMPLATE_META[t].label}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-slate-400">
                    {TEMPLATE_META[t].subtitle}
                  </span>
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre (ej. Empresa Andina SpA, Club Deportivo, Junta #4)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-teal-500"
            />
            <input
              type="text"
              maxLength={240}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Descripción breve (opcional)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {busy ? "Provisionando DID y creando..." : "Crear Espacio con did:t3n"}
            </button>
          </form>
        )}

        {/* Selector horizontal de Espacios */}
        <section className="flex gap-2 overflow-x-auto pb-1">
          {loadingList && spaces.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400">
              Cargando espacios...
            </div>
          ) : (
            spaces.map((sp) => {
              const active = sp.id === selectedId;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedId(sp.id)}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-teal-400 bg-slate-900 text-white"
                      : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-teal-400" />
                    <span className="text-xs font-bold">{sp.name}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                    <span
                      className={`rounded-full border px-1.5 py-0.5 font-semibold ${TEMPLATE_META[sp.type].badgeClass}`}
                    >
                      {TEMPLATE_META[sp.type].label}
                    </span>
                    <span>
                      {sp.membersCount}/{sp.maxMembers}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>

        {detail && (
          <>
            {/* Sub-navegación limpia del espacio */}
            <nav
              aria-label={t("Secciones del espacio", "Space sections")}
              className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1"
            >
              {(
                [
                  {
                    id: "alerts",
                    label: t("Alertas", "Alerts"),
                    count: detail.alertRules.filter((r) => r.enabled).length,
                    icon: Bell
                  },
                  {
                    id: "activity",
                    label: t("Actividad", "Activity"),
                    count: detail.posts.length,
                    icon: Megaphone
                  },
                  {
                    id: "members",
                    label: t("Miembros", "Members"),
                    count: detail.members.length,
                    icon: Users
                  },
                  {
                    id: "settings",
                    label: t("Ajustes", "Settings"),
                    count: null,
                    icon: Settings
                  }
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-bold transition ${
                      isActive
                        ? "bg-teal-600 text-white shadow"
                        : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>
                      {tab.label}
                      {tab.count !== null && tab.count > 0
                        ? ` (${tab.count})`
                        : ""}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Pestaña 1: ALERTAS DEL ESPACIO */}
            {activeTab === "alerts" && (
              <SpaceAlertsPanel
                space={detail.space}
                alertRules={detail.alertRules}
                isAdmin={isAdmin}
                evidences={evidences}
                isPostCreationWizard={postCreationSpaceId === detail.space.id}
                onDismissWizard={() => setPostCreationSpaceId(null)}
                onReload={async () => {
                  await Promise.all([loadDetail(detail.space.id), loadSpaces(detail.space.id)]);
                }}
                onFeedback={(msg) => {
                  setError(null);
                  setFeedback(msg);
                }}
                onError={(msg) => {
                  setFeedback(null);
                  setError(msg);
                }}
              />
            )}

            {/* Pestaña 4: AJUSTES + DID */}
            {activeTab === "settings" && (
            <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-3.5 py-3 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                  <Fingerprint className="h-3.5 w-3.5" />
                  {t(
                    "Identidad Verificable del Espacio",
                    "Space Verifiable Identity"
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                    {t("Rol:", "Role:")} {detail.space.myRole}
                  </span>
                </div>
              </div>
              <details className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2">
                <summary className="cursor-pointer text-[11px] font-semibold text-slate-300">
                  {t("Ver identificador criptográfico (DID)", "View cryptographic ID (DID)")}
                </summary>
                <p className="mt-1.5 break-all font-mono text-[10px] text-sky-300">
                  {detail.space.spaceDidT3n ?? "Pendiente de provisión T3N"}
                </p>
              </details>

              {isOwner && (
                <div className="space-y-4 border-t border-slate-800 pt-3">
                  <form
                    onSubmit={(e) => void handleSaveSpaceSettings(e)}
                    className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3"
                  >
                    <h3 className="text-xs font-bold text-white">
                      Configuración del Espacio (OWNER)
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={60}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Nombre del espacio"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500 sm:col-span-2"
                      />
                      <input
                        type="number"
                        min={Math.max(2, detail.members.length)}
                        max={
                          detail.space.type === "PROTECTION"
                            ? 5
                            : detail.space.type === "FAMILY"
                              ? 15
                              : detail.space.type === "NEIGHBORS"
                                ? 100
                                : detail.space.type === "CLUB_DAO"
                                  ? 250
                                  : 500
                        }
                        value={editMaxMembers}
                        onChange={(e) =>
                          setEditMaxMembers(Number(e.target.value))
                        }
                        aria-label="Cupo máximo de miembros"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={240}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Descripción pública o propósito (opcional)"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                    >
                      Guardar cambios
                    </button>
                  </form>

                  {/* Transferencia de Propiedad */}
                  {(() => {
                    const eligibleAdmins = detail.members.filter(
                      (m) => m.role === "ADMIN" && Boolean(m.userId)
                    );
                    return (
                      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-400" />
                          Transferir Propiedad (OWNER)
                        </h3>
                        {eligibleAdmins.length === 0 ? (
                          <p className="text-[11px] text-slate-400">
                            Para transferir la propiedad, primero promueve a{" "}
                            <strong className="text-slate-200">ADMIN</strong> a
                            un miembro con cuenta Cifrate activa.
                          </p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={transferTargetId}
                              onChange={(e) =>
                                setTransferTargetId(e.target.value)
                              }
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none"
                            >
                              <option value="">
                                Selecciona un ADMIN receptor...
                              </option>
                              {eligibleAdmins.map((adm) => (
                                <option key={adm.id} value={adm.id}>
                                  {adm.aliasLabel} (
                                  {adm.memberDidT3n.slice(0, 14)}...)
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busy || !transferTargetId}
                              onClick={() => void handleTransferOwner()}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                            >
                              Transferir OWNER
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Zona de Eliminación */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 p-3">
                    {detail.space.type === "PROTECTION" ? (
                      <p className="text-[11px] text-slate-300">
                        El Espacio de Protección principal no puede eliminarse
                        porque resguarda tu Círculo de Confianza.
                      </p>
                    ) : !deleteConfirmStep ? (
                      <>
                        <span className="text-[11px] text-rose-200">
                          Eliminar permanentemente este espacio y sus registros.
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmStep(true)}
                          className="rounded-lg border border-rose-500/50 bg-rose-950 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900"
                        >
                          Eliminar Espacio
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] font-bold text-rose-200">
                          ¿Confirmas eliminación definitiva?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmStep(false)}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteSpace()}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            Confirmar eliminación
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </section>
            )}

            {/* Pestaña 3: MIEMBROS + INVITACIONES + QR */}
            {activeTab === "members" && isAdmin && (
              <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <div>
                  <h2 className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <QrCode className="h-4 w-4 text-teal-400" />
                    Invitar por Enlace o QR
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Cada miembro crea/conecta su did:t3n y recibe VC{" "}
                    <code className="text-teal-300">
                      {detail.space.vcRoleLabel}
                    </code>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {TEMPLATE_META[detail.space.type].defaultReusable && (
                    <select
                      value={inviteMaxUses}
                      onChange={(e) => setInviteMaxUses(Number(e.target.value))}
                      className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value={10}>QR grupal (10 cupos)</option>
                      <option value={50}>QR grupal (50 cupos)</option>
                      <option value={100}>QR grupal (100 cupos)</option>
                      {detail.space.maxMembers >= 250 && (
                        <option value={250}>QR grupal (250 cupos)</option>
                      )}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGenerateInvite()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {TEMPLATE_META[detail.space.type].defaultReusable
                      ? "Generar Enlace + QR Grupal"
                      : "Generar Invitación + QR (1 uso)"}
                  </button>
                </div>

                {latestInvite && (
                  <div className="space-y-3 rounded-xl border border-teal-500/40 bg-teal-950/20 p-3">
                    <div className="flex justify-center">
                      <QrCodeBox
                        value={getInviteFullUrl(latestInvite)}
                        label={`QR para ${detail.space.name}`}
                      />
                    </div>
                    <p className="break-all rounded-lg bg-slate-950 p-2 font-mono text-[10px] text-slate-300">
                      {getInviteFullUrl(latestInvite)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Únete a "${detail.space.name}" en Cifrate para recibir tu credencial verificable: ${getInviteFullUrl(latestInvite)}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Enviar por WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                      >
                        {copiedInvite ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copiar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {detail.invites.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Invitaciones / QR activos ({detail.invites.length})
                    </span>
                    {detail.invites.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0 text-slate-300">
                          <span className="font-mono font-semibold text-teal-300">
                            {inv.usesCount}/{inv.maxUses} usos
                          </span>{" "}
                          · vence{" "}
                          {new Date(inv.expiresAt).toLocaleDateString("es-CL")}
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRevokeInvite(inv.id)}
                          className="shrink-0 rounded-md border border-rose-500/40 bg-rose-950/30 px-2 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-900/50"
                        >
                          Revocar QR
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Pestaña 2: ACTIVIDAD Y FEED DEL ESPACIO */}
            {activeTab === "activity" && (
            <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Actividad del Espacio
                </h2>
                {(detail.space.type === "FAMILY" ||
                  detail.space.type === "ENTERPRISE") && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickFamilyCheckin()}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {detail.space.type === "ENTERPRISE"
                      ? "Check-in Terreno"
                      : "Llegué bien"}
                  </button>
                )}
                {detail.space.type === "PROTECTION" && (
                  <Link
                    href="/vault/circle"
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/40"
                  >
                    <Shield className="h-3 w-3" /> Gestionar Guardianas
                  </Link>
                )}
              </div>

              {canAuthorPost && (
                <form
                  onSubmit={(e) => void handlePublishPost(e)}
                  className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {detail.space.type === "ENTERPRISE" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPostType("WHISTLEBLOW")}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            postType === "WHISTLEBLOW"
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          Denuncia Confidencial
                        </button>
                        <button
                          type="button"
                          onClick={() => setPostType("CHECKIN")}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            postType === "CHECKIN"
                              ? "bg-amber-600 text-white"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          Terreno
                        </button>
                      </>
                    )}
                    {detail.space.type === "FAMILY" && (
                      <button
                        type="button"
                        onClick={() => setPostType("CHECKIN")}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          postType === "CHECKIN"
                            ? "bg-amber-600 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        Check-in
                      </button>
                    )}
                    {(detail.space.type === "NEIGHBORS" ||
                      (detail.space.type === "ENTERPRISE" && isAdmin)) && (
                      <button
                        type="button"
                        onClick={() => setPostType("COMMUNITY_ALERT")}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          postType === "COMMUNITY_ALERT"
                            ? "bg-rose-600 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {detail.space.type === "ENTERPRISE"
                          ? "Alerta Interna (TEE)"
                          : "Alerta Barrial (TEE)"}
                      </button>
                    )}
                    {(detail.space.type === "CLUB_DAO" ||
                      detail.space.type === "ENTERPRISE") &&
                      isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPostType("MINUTES")}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                              postType === "MINUTES"
                                ? "bg-teal-600 text-white"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            Acta (TEE)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPostType("POLL")}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                              postType === "POLL"
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            Votación (TEE)
                          </button>
                        </>
                      )}
                    {(isAdmin || detail.space.type !== "ENTERPRISE") && (
                      <button
                        type="button"
                        onClick={() => setPostType("ANNOUNCEMENT")}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          postType === "ANNOUNCEMENT"
                            ? "bg-sky-600 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        Aviso
                      </button>
                    )}
                  </div>

                  {postType === "WHISTLEBLOW" && (
                    <label className="flex items-start gap-2 rounded-lg border border-indigo-500/40 bg-indigo-950/40 p-2.5 text-[11px] text-indigo-100">
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <span>
                        <strong>Modo Anónimo Verificable (Zero-Knowledge):</strong>{" "}
                        oculta tu alias y DID incluso ante RRHH/Cumplimiento,
                        sellando en TEE que eres colaborador verificado.
                      </span>
                    </label>
                  )}

                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder={
                      postType === "WHISTLEBLOW"
                        ? "Asunto del reporte confidencial (ref. Ley Karin)"
                        : "Título breve"
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
                  />
                  <textarea
                    required
                    rows={2}
                    maxLength={2000}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder={
                      postType === "WHISTLEBLOW"
                        ? "Describe hechos, fechas o área involucrada..."
                        : "Mensaje, acuerdo o detalle..."
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-500"
                  />

                  {postType === "POLL" && (
                    <div>
                      <label className="mb-1 block text-[10px] text-slate-400">
                        Opciones de voto (una por línea)
                      </label>
                      <textarea
                        rows={2}
                        value={pollOptionsText}
                        onChange={(e) => setPollOptionsText(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}

                  {(postType === "WHISTLEBLOW" ||
                    postType === "COMMUNITY_ALERT") &&
                    evidences.length > 0 && (
                      <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                        <FileLock2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                        <select
                          value={postEvidenceId}
                          onChange={(e) => setPostEvidenceId(e.target.value)}
                          className="flex-1 bg-transparent text-[11px] text-slate-200 outline-none"
                        >
                          <option value="" className="bg-slate-900">
                            {t(
                              "Adjuntar sello de Bóveda Forense (opcional)",
                              "Attach Forensic Vault seal (optional)"
                            )}
                          </option>
                          {evidences.slice(0, 10).map((ev) => (
                            <option
                              key={ev.id}
                              value={ev.id}
                              className="bg-slate-900"
                            >
                              {ev.evidenceType} ·{" "}
                              {new Date(ev.createdAt).toLocaleDateString()} ·{" "}
                              {ev.ciphertextHashSha256.slice(0, 10)}...
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                  <button
                    type="submit"
                    disabled={busy}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                      postType === "WHISTLEBLOW"
                        ? "bg-indigo-600 hover:bg-indigo-500"
                        : "bg-slate-800 hover:bg-slate-700"
                    }`}
                  >
                    {postType === "WHISTLEBLOW" ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Megaphone className="h-3.5 w-3.5 text-teal-400" />
                    )}
                    {postType === "WHISTLEBLOW"
                      ? "Enviar Denuncia Confidencial (TEE)"
                      : "Publicar en Espacio"}
                  </button>
                </form>
              )}

              {detail.posts.length === 0 ? (
                <p className="py-3 text-center text-xs text-slate-500">
                  Aún no hay publicaciones visibles en este espacio.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {detail.posts.map((post) => (
                    <div
                      key={post.id}
                      className={`space-y-2 rounded-xl border p-3 text-xs ${
                        post.isConfidential
                          ? "border-indigo-500/40 bg-indigo-950/20"
                          : "border-slate-800 bg-slate-950"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-bold text-white">
                          {post.type === "COMMUNITY_ALERT" && (
                            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          {post.type === "POLL" && (
                            <Vote className="h-3.5 w-3.5 text-indigo-400" />
                          )}
                          {post.type === "WHISTLEBLOW" && (
                            <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
                          )}
                          {post.title}
                        </span>
                        <div className="flex items-center gap-1">
                          {post.isConfidential && (
                            <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[9px] font-bold text-indigo-300">
                              CONFIDENCIAL · CUMPLIMIENTO
                            </span>
                          )}
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                            {post.type}
                          </span>
                        </div>
                      </div>
                      <p className="text-slate-300">{post.body}</p>

                      {post.evidenceSha256 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/30 bg-indigo-950/30 px-2.5 py-1.5 text-[10px]">
                          <span className="inline-flex items-center gap-1.5 font-mono text-indigo-200">
                            <FileLock2 className="h-3 w-3 text-indigo-400" />
                            Evidencia E2EE: {post.evidenceSha256.slice(0, 14)}...
                          </span>
                          <Link
                            href={`/verify?hash=${encodeURIComponent(post.evidenceSha256)}`}
                            className="font-semibold text-teal-300 underline hover:text-teal-200"
                          >
                            {t("Verificar sello", "Verify seal")}
                          </Link>
                        </div>
                      )}

                      {post.type === "POLL" && post.pollOptions && (
                        <div className="space-y-1.5 pt-1">
                          {post.pollOptions.map((opt) => {
                            const count = post.pollVotes?.[opt] ?? 0;
                            const chosen = post.myVote === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => void handleVote(post.id, opt)}
                                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                                  chosen
                                    ? "border-indigo-400 bg-indigo-950/60 text-white"
                                    : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                                }`}
                              >
                                <span>{opt}</span>
                                <span className="font-mono font-bold text-indigo-300">
                                  {count} votos
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-500">
                        <span>
                          {post.authorAlias} ({post.authorDidPrefix})
                        </span>
                        {post.merkleRoot && (
                          <span className="font-mono text-sky-400">
                            TEE Merkle: {post.merkleRoot.slice(0, 14)}...
                          </span>
                        )}
                      </div>

                      {post.type === "WHISTLEBLOW" && (
                        <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-slate-950/80 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                post.caseStatus === "RESOLVED"
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                  : post.caseStatus === "IN_REVIEW"
                                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                    : "border-sky-500/40 bg-sky-500/15 text-sky-300"
                              }`}
                            >
                              {post.caseStatus === "RESOLVED"
                                ? "CASO RESUELTO"
                                : post.caseStatus === "IN_REVIEW"
                                  ? "EN REVISIÓN"
                                  : "RECIBIDA"}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleOpenCaseEditor(post)}
                                className="rounded-lg border border-indigo-500/40 bg-indigo-950/60 px-2 py-0.5 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-900/60"
                              >
                                {openCaseId === post.id
                                  ? "Cerrar gestión"
                                  : "Gestionar caso"}
                              </button>
                            )}
                          </div>

                          {post.resolutionNote && (
                            <p className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-[11px] text-slate-200">
                              <strong className="text-indigo-300">
                                Nota de Cumplimiento:
                              </strong>{" "}
                              {post.resolutionNote}
                            </p>
                          )}

                          {isAdmin && openCaseId === post.id && (
                            <div className="space-y-2 border-t border-slate-800 pt-2">
                              <select
                                value={caseStatusDraft}
                                onChange={(e) =>
                                  setCaseStatusDraft(
                                    e.target.value as WhistleblowCaseStatus
                                  )
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none"
                              >
                                <option value="RECEIVED">Recibida</option>
                                <option value="IN_REVIEW">
                                  En revisión / Investigación
                                </option>
                                <option value="RESOLVED">Resuelta</option>
                              </select>
                              <textarea
                                rows={2}
                                maxLength={1000}
                                value={caseNoteDraft}
                                onChange={(e) =>
                                  setCaseNoteDraft(e.target.value)
                                }
                                placeholder="Nota interna / resolución confidencial (visible al comité y al denunciante si no fue anónimo)..."
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveCase(post.id)}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                              >
                                Guardar estado en TEE
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
            )}

            {/* Miembros Verificados (dentro de Pestaña 3) */}
            {activeTab === "members" && (
            <section className="space-y-2.5">
              {detail.space.type === "PROTECTION" && (
                <Link
                  href="/vault/circle"
                  className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-950/20 px-3.5 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/40"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="h-4 w-4 text-rose-400" />
                    {t(
                      "Gestionar teléfonos WhatsApp de tus Guardianas",
                      "Manage Guardians' WhatsApp phone numbers"
                    )}
                  </span>
                  <span className="text-[11px] text-rose-300">→</span>
                </Link>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Users className="h-3.5 w-3.5" />
                  Miembros Verificados ({detail.members.length}/
                  {detail.space.maxMembers})
                </h2>

                <div className="flex items-center gap-1">
                  {(["ALL", "ADMINS", "MEMBERS"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMemberRoleFilter(tab)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        memberRoleFilter === tab
                          ? "bg-teal-600 text-white"
                          : "bg-slate-900 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {tab === "ALL"
                        ? "Todos"
                        : tab === "ADMINS"
                          ? "Admins"
                          : "Miembros"}
                    </button>
                  ))}
                </div>
              </div>

              {detail.members.length > 1 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder="Buscar por alias, did:t3n o credencial VC..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pl-8 pr-3 text-xs text-white outline-none focus:border-teal-500"
                  />
                </div>
              )}

              {detail.members
                .filter((member) => {
                  if (
                    memberRoleFilter === "ADMINS" &&
                    member.role === "MEMBER"
                  ) {
                    return false;
                  }
                  if (
                    memberRoleFilter === "MEMBERS" &&
                    member.role !== "MEMBER"
                  ) {
                    return false;
                  }
                  const q = memberQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    member.aliasLabel.toLowerCase().includes(q) ||
                    member.memberDidT3n.toLowerCase().includes(q) ||
                    member.vcRoleLabel.toLowerCase().includes(q)
                  );
                })
                .map((member) => (
                <div
                  key={member.id}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-white">
                        {member.aliasLabel}
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {member.vcRoleLabel}
                      </span>
                      {member.role !== "MEMBER" && (
                        <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                          {member.role}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-[10px] text-sky-300">
                      {member.memberDidT3n}
                    </p>
                    {member.vcReceiptId && (
                      <p className="truncate font-mono text-[10px] text-slate-400">
                        VC: {member.vcReceiptId}
                      </p>
                    )}
                  </div>

                  {isAdmin && member.role !== "OWNER" && (
                    <div className="flex shrink-0 items-center gap-1">
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => void handleToggleRole(member)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-slate-700"
                        >
                          <UserCog className="h-3 w-3" />
                          {member.role === "ADMIN"
                            ? "Quitar Admin"
                            : "Hacer Admin"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRevokeMember(member.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-300"
                        aria-label={`Revocar a ${member.aliasLabel}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </section>
            )}
          </>
        )}
      </main>

      <VaultNav />
    </div>
  );
}

export default function SpacesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Cargando ecosistema de espacios...
        </div>
      }
    >
      <SpacesContent />
    </Suspense>
  );
}
