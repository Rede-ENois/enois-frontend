import { texts } from "@/texts";
import type { AddModeratorFormViewProps } from "@/types/components/moderation/add-moderator-form-view-props";
import type { AdminActionButtonProps } from "@/types/components/moderation/admin-action-button-props";
import type { AdminAddFormProps } from "@/types/components/moderation/admin-add-form-props";
import type { AdminListRowViewProps } from "@/types/components/moderation/admin-list-row-view-props";
import type { AdminListViewProps } from "@/types/components/moderation/admin-list-view-props";
import type { AdminSectionCardViewProps } from "@/types/components/moderation/admin-section-card-view-props";
import type { ApplicationCardProps } from "@/types/components/moderation/application-card-props";
import { Button, Input, LoadingState, Textarea } from "@rede-enois/design-system/ui";

import { dataHora } from "@/lib/date/format";

import { UserPicker } from "@/components/user-picker";

/** Título de seção do painel (o mesmo estilo de todas as abas). */
export function AdminSectionHeading({ children }: { children: string }) {
  return (
    <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">{children}</h2>
  );
}

/** Cartão de seção do painel: título (+ descrição opcional) e conteúdo. */
export function AdminSectionCard({ title, description, children }: AdminSectionCardViewProps) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <AdminSectionHeading>{title}</AdminSectionHeading>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** "Nada aqui": o texto curto de lista vazia usado nas seções de administração. */
export function AdminSurfaceState({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-border-soft bg-surface-card p-4 text-sm text-text-subtle">
      {text}
    </p>
  );
}

/** Lista administrativa: carregando, vazia ou os itens num `<ul>` com espaçamento. */
export function AdminListView({ loading, empty, count, children }: AdminListViewProps) {
  if (loading) return <LoadingState />;
  if (count === 0) return <AdminSurfaceState text={empty} />;
  return <ul className="space-y-2">{children}</ul>;
}

/** Uma linha de lista administrativa: nome, @username e a ação à direita. */
export function AdminListRow({ title, subtitle, action }: AdminListRowViewProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-soft bg-surface-card p-3">
      <div className="min-w-0">
        <p className="truncate text-sm text-text-strong">{title}</p>
        {subtitle ? <p className="truncate text-xs text-text-subtle">{subtitle}</p> : null}
      </div>
      {action}
    </li>
  );
}

/** Botão pequeno padrão das listas administrativas (pílula, destrutivo ou neutro). */
export function AdminActionButton({
  label,
  destructive,
  disabled,
  onClick,
}: AdminActionButtonProps) {
  return (
    <Button
      size="sm"
      variant={destructive ? "destructive" : "default"}
      className="rounded-full"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

/** Adicionar admin: username + botão. */
export function AdminAddForm({
  value,
  onValue,
  placeholder,
  label,
  submitLabel,
  submitDisabled,
  onSubmit,
}: AdminAddFormProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        value={value}
        onChange={(event) => onValue(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="max-w-xs"
      />

      <Button size="sm" disabled={submitDisabled} onClick={onSubmit}>
        {submitLabel}
      </Button>
    </div>
  );
}

/** Nomeação direta: o admin escolhe a pessoa pelo picker e informa uma nota. */
export function AddModeratorFormView({
  title,
  description,
  usernameLabel,
  username,
  onUsername,
  usernamePlaceholder,
  noteLabel,
  note,
  onNote,
  notePlaceholder,
  submitLabel,
  submitDisabled,
  onSubmit,
}: AddModeratorFormViewProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
      <h2 className="text-base font-medium">{title}</h2>

      <p className="text-sm text-muted-foreground">{description}</p>

      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="space-y-1">
          <span className="text-sm font-medium text-text-strong">{usernameLabel}</span>

          {/* Busca por NOME ou @username (mesmo picker do Pagar da carteira): a escolha
              resolve para o username — o identificador que a nomeação usa. */}
          <UserPicker value={username} onChange={onUsername} placeholder={usernamePlaceholder} />
        </div>

        <label className="block space-y-1">
          <span className="text-sm font-medium text-text-strong">{noteLabel}</span>

          <Input
            value={note}
            onChange={(event) => onNote(event.target.value)}
            maxLength={1000}
            placeholder={notePlaceholder}
          />
        </label>

        <Button type="submit" size="sm" className="rounded-full" disabled={submitDisabled}>
          {submitLabel}
        </Button>
      </form>
    </section>
  );
}

/** Um cartão de candidatura a moderador: contexto, nota e decisão. */
export function ApplicationCard({
  application,
  note,
  deciding,
  onNote,
  onApprove,
  onReject,
}: ApplicationCardProps) {
  return (
    <li className="space-y-3 rounded-2xl border border-border-soft bg-surface-card p-4">
      <p className="text-xs text-text-subtle">
        {texts.moderator.admin.applicant}:{" "}
        <span className="text-text-strong">
          {application.name ?? application.username ?? application.userId}
        </span>
        {application.username && <span> (@{application.username})</span>}
        {" · "}
        {dataHora(application.createdAt)}
      </p>

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
          {texts.moderator.admin.motivation}
        </p>

        <p className="whitespace-pre-wrap text-sm text-text-strong">{application.motivation}</p>
      </div>

      {application.experience && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
            {texts.moderator.admin.experience}
          </p>

          <p className="whitespace-pre-wrap text-sm text-text-subtle">{application.experience}</p>
        </div>
      )}

      {application.availability && (
        <p className="text-xs text-text-subtle">
          {texts.moderator.admin.availability}: {application.availability}
        </p>
      )}

      <label className="block space-y-1">
        <span className="text-sm font-medium text-text-strong">{texts.moderator.admin.note}</span>

        <Textarea
          value={note}
          onChange={(event) => onNote(event.target.value)}
          maxLength={1000}
          rows={2}
          placeholder={texts.moderator.admin.notePlaceholder}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="rounded-full" disabled={deciding} onClick={onApprove}>
          {texts.moderator.admin.approve}
        </Button>

        <Button
          size="sm"
          variant="destructive"
          className="rounded-full"
          disabled={deciding || note.trim().length < 5}
          onClick={onReject}
        >
          {texts.moderator.admin.reject}
        </Button>
      </div>
    </li>
  );
}
