import { zodResolver } from '@hookform/resolvers/zod';
import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { LuChevronDown as ChevronDown } from 'react-icons/lu';
import {
  LuPlus as RiAddLine,
  LuCamera as RiCameraLine,
  LuCheck as RiCheckLine,
  LuX as RiCloseLine,
  LuTrash2 as RiDeleteBin6Line,
  LuLoaderCircle as RiLoader4Line,
  LuShield as RiShieldLine,
  LuGripVertical as RiGripLine,
  LuPencil as RiPencilLine,
} from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/patterns/PageHeader';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Toast } from '../../components/ui/Toast';
import {
  Field,
  FIELD_CONTROL,
  FIELD_CONTROL_ERROR,
  FORM_FOOTER,
  FORM_GRID,
} from '../../components/ui/Field';
import { ALL_PERMISSIONS, PERMISSION_LABELS } from '../../hooks/usePermissions';
import { usersApi } from '../../infra/usersApi';
import {
  TeamMemberEditFormData,
  TeamMemberEditSchema,
  TeamMemberFormData,
  TeamMemberSchema,
} from '../../schemas';
import { AREA_LABELS } from '../../infra/serviceAreasApi';
import { MemberAreas, useTeamAreas } from './MemberAreas';
import { EmployeePermission, StaffMember } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { registeredPhone } from '../../utils/phoneDisplay';
import { useDragReorder } from './useDragReorder';

interface TeamManagerProps {
  staff: StaffMember[];
  shopWhatsApp?: string | null;
  onUpdateTeam: (newTeam: StaffMember[]) => Promise<void> | void;
  currentAdminId: string;
}

// Números antigos podem não seguir a máscara atual. Não descarte nenhum dígito.
const memberPhone = (phone?: string | null) => registeredPhone(phone) || phone || '';

export const TeamManager: React.FC<TeamManagerProps> = ({
  staff,
  shopWhatsApp,
  onUpdateTeam,
  currentAdminId,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const teamAreas = useTeamAreas(staff.length);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [avatarUploadingId, setAvatarUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarTargetId, setAvatarTargetId] = useState<string | null>(null);
  const [editingPermissionsId, setEditingPermissionsId] = useState<string | null>(null);
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [permissionsSaving, setPermissionsSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TeamMemberFormData>({
    resolver: zodResolver(TeamMemberSchema),
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const editForm = useForm<TeamMemberEditFormData>({
    resolver: zodResolver(TeamMemberEditSchema),
    defaultValues: { name: '', email: '', phone: '', cpf: '', password: '' },
  });

  const startEdit = (member: StaffMember) => {
    if (editingId === member.id) {
      setEditingId(null);
      return;
    }
    setEditingPermissionsId(null);
    setDeleteConfirmId(null);
    editForm.reset({
      name: member.name,
      email: member.email,
      phone: memberPhone(member.phone),
      cpf: '',
      password: '',
    });
    setEditingId(member.id);
  };

  const handleSaveEdit = async (data: TeamMemberEditFormData) => {
    if (!editingId) return;
    setEditSaving(true);
    try {
      await onUpdateTeam(
        staff.map(m =>
          m.id === editingId
            ? ({
                ...m,
                name: data.name,
                email: data.email,
                ...(data.phone && memberPhone(data.phone) !== memberPhone(m.phone)
                  ? { phone: data.phone }
                  : {}),
                ...(data.cpf ? { cpf: data.cpf } : {}),
                ...(data.password ? { password: data.password } : {}),
              } as StaffMember)
            : m
        )
      );
      setEditingId(null);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Não foi possível salvar as alterações'));
    } finally {
      setEditSaving(false);
    }
  };

  const reorderMembers = async (ids: string[]) => {
    const byId = new Map(staff.map(m => [m.id, m]));
    const next = ids.map(id => byId.get(id)).filter((m): m is StaffMember => Boolean(m));
    try {
      await onUpdateTeam(next);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Não foi possível salvar a nova ordem'));
    }
  };

  const { orderedIds, draggingId, setItemRef, getHandleProps } = useDragReorder({
    ids: staff.map(m => m.id),
    onCommit: reorderMembers,
  });
  const orderedStaff = orderedIds
    .map(id => staff.find(m => m.id === id))
    .filter((m): m is StaffMember => Boolean(m));

  const handleAddMember = async (data: TeamMemberFormData) => {
    setSaving(true);
    const newMember: StaffMember & { cpf: string; password: string } = {
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      phone: data.phone,
      password: data.password,
      cpf: data.cpf,
      role: 'EMPLOYEE',
      permissions: ['QUEUE_MANAGE', 'APPOINTMENTS_MANAGE', 'CLIENTS_MANAGE', 'PACKAGES_SELL'],
    };

    try {
      await onUpdateTeam([...staff, newMember]);
      reset();
      setIsAdding(false);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Não foi possível cadastrar o funcionário'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async (id: string) => {
    try {
      await onUpdateTeam(staff.filter(m => m.id !== id));
      setDeleteConfirmId(null);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Não foi possível remover o membro'));
    }
  };

  const handleAvatarClick = (memberId: string) => {
    setAvatarTargetId(memberId);
    fileInputRef.current?.click();
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !avatarTargetId) return;

    setAvatarUploadingId(avatarTargetId);
    try {
      const { uploadUrl, publicUrl } = await usersApi.getAvatarUploadUrl(avatarTargetId, file.type);
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      if (!putRes.ok) throw new Error('Falha ao enviar arquivo');
      await usersApi.confirmAvatar(avatarTargetId, publicUrl);
      const updated = staff.map(m =>
        m.id === avatarTargetId ? { ...m, avatarUrl: publicUrl } : m
      );
      await onUpdateTeam(updated);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Erro ao enviar foto'));
    } finally {
      setAvatarUploadingId(null);
      setAvatarTargetId(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleTogglePermission = async (memberId: string, perm: EmployeePermission) => {
    setPermissionsSaving(true);
    try {
      const member = staff.find(m => m.id === memberId);
      if (!member) return;
      const current = member.permissions ?? [];
      const updated = current.includes(perm) ? current.filter(p => p !== perm) : [...current, perm];
      const newTeam = staff.map(m => (m.id === memberId ? { ...m, permissions: updated } : m));
      await onUpdateTeam(newTeam);
    } catch (err) {
      setErrorToast(getErrorMessage(err, 'Erro ao atualizar permissões'));
    } finally {
      setPermissionsSaving(false);
    }
  };

  return (
    <div className="mt-6 animate-fade-in">
      {errorToast && (
        <Toast message={errorToast} type="error" duration={6000} onClose={() => setErrorToast(null)} />
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        onChange={handleAvatarUpload}
        className="hidden"
      />

      <PageHeader
        title="Equipe & Acessos"
        description="Profissionais e permissões do salão."
        className="mb-4"
        actions={
          <Button
            onClick={() => {
              setIsAdding(!isAdding);
              setErrorToast(null);
            }}
          >
            <RiAddLine size={16} /> Adicionar
          </Button>
        }
      />

      {isAdding && (
        <form
          onSubmit={handleSubmit(handleAddMember)}
          autoComplete="off"
          className="mb-4 rounded-xl border border-border bg-surface p-4 animate-fade-in-down"
        >
          <h4 className="mb-3 text-sm font-bold text-text-primary">Novo Membro</h4>
          <div className="space-y-4">
            <Field label="Nome" error={errors.name?.message}>
              <input
                type="text"
                placeholder="Ex.: Carlos"
                className={errors.name ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                {...register('name')}
              />
            </Field>
            <div className={FORM_GRID}>
              <Field label="E-mail" error={errors.email?.message}>
                <input
                  type="email"
                  placeholder="email@exemplo.com"
                  autoComplete="off"
                  className={errors.email ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                  {...register('email')}
                />
              </Field>
              <Field label="CPF" error={errors.cpf?.message}>
                <input
                  type="text"
                  placeholder="Somente números"
                  className={errors.cpf ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                  {...register('cpf')}
                />
              </Field>
            </div>
            <Field label="WhatsApp" hint="Recebe os atendimentos do dia e pode ver e marcar a agenda pelo WhatsApp." error={errors.phone?.message}>
              <input
                type="tel"
                placeholder="DDD + número"
                autoComplete="off"
                className={errors.phone ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                {...register('phone')}
              />
            </Field>
            <Field label="Senha" error={errors.password?.message}>
              <input
                type="password"
                placeholder="Senha de acesso"
                autoComplete="new-password"
                className={errors.password ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                {...register('password')}
              />
            </Field>

            <div className={FORM_FOOTER}>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setIsAdding(false)}
                className="flex-1"
              >
                Cancelar
              </Button>
              <Button type="submit" loading={saving} className="flex-1">
                Cadastrar
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {orderedStaff.map(member => {
          const isEmployee = member.role === 'EMPLOYEE';
          const personalPhone = memberPhone(member.phone);
          const isCurrentOwner = member.role === 'OWNER' && member.id === currentAdminId;
          const phone = personalPhone || (isCurrentOwner ? registeredPhone(shopWhatsApp) : '');
          const isPermissionsExpanded = editingPermissionsId === member.id;
          const isOwnerRowExpanded = expandedMemberId === member.id;
          const memberPerms = member.permissions ?? [];

          const toggleOwnerRow = () => {
            setExpandedMemberId(isOwnerRowExpanded ? null : member.id);
          };

          const togglePermissions = () => {
            setEditingPermissionsId(isPermissionsExpanded ? null : member.id);
          };

          return (
            <div
              key={member.id}
              ref={setItemRef(member.id)}
              className={`overflow-hidden rounded-lg border bg-surface transition-shadow ${
                draggingId === member.id
                  ? 'border-accent shadow-xl ring-2 ring-accent/40'
                  : 'border-border'
              }`}
            >
              <div
                className={`relative flex items-center justify-between gap-3 p-3 ${
                  !isEmployee ? 'cursor-pointer hover:bg-bg/50' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {staff.length > 1 && (
                    <button
                      {...getHandleProps(member.id, member.name)}
                      className="relative z-10 -mr-1 flex min-h-10 w-7 shrink-0 cursor-grab items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing"
                    >
                      <RiGripLine size={16} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAvatarClick(member.id)}
                    className="group relative z-10 cursor-pointer"
                    title="Alterar foto"
                    aria-label={`Alterar foto de ${member.name}`}
                  >
                    <Avatar src={member.avatarUrl} name={member.name} size="sm" />
                    {avatarUploadingId === member.id && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                        <RiLoader4Line size={14} className="animate-spin text-white" />
                      </div>
                    )}
                    {/* Selo sempre visível: no celular não existe hover para revelar a câmera. */}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-sm transition-colors group-hover:text-text-primary"
                    >
                      <RiCameraLine size={11} />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-medium text-text-primary">
                      {member.name} {member.id === currentAdminId && '(Você)'}
                    </h4>
                    <p className="flex flex-wrap items-center gap-1 text-xs text-text-muted">
                      <span className="truncate">{member.email}</span>
                      <span className="rounded border border-border bg-bg px-1 uppercase text-[0.6rem]">
                        {member.role === 'MASTER_ADMIN'
                          ? 'Admin'
                          : member.role === 'OWNER'
                            ? 'Dono'
                            : 'Funcionário'}
                      </span>
                    </p>
                    {phone && (
                      <p className="mt-1 flex flex-wrap gap-x-1 text-xs text-text-secondary">
                        <span>{personalPhone ? 'WhatsApp' : 'WhatsApp do estabelecimento'}</span>
                        <span className="whitespace-nowrap">{phone}</span>
                      </p>
                    )}
                    {teamAreas.offered.length > 1 && teamAreas.byMember[member.id] && (
                      <p className="mt-1 text-xs text-text-secondary">
                        Atende: {teamAreas.byMember[member.id].length
                          ? teamAreas.byMember[member.id].map(area => AREA_LABELS[area]).join(', ')
                          : 'todas as modalidades'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {isEmployee && member.id !== currentAdminId && (
                    <>
                      <button
                        type="button"
                        aria-label={`Editar dados de ${member.name}`}
                        aria-expanded={editingId === member.id}
                        onClick={() => startEdit(member)}
                        className={`flex items-center justify-center rounded-lg p-2 min-h-10 min-w-10 transition-colors ${editingId === member.id ? 'bg-accent/10 text-accent' : 'text-text-muted hover:bg-accent/10 hover:text-accent'}`}
                        title="Editar dados"
                      >
                        <RiPencilLine size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={togglePermissions}
                        className={`flex items-center justify-center rounded-lg p-2 min-h-10 min-w-10 transition-colors ${isPermissionsExpanded ? 'bg-accent/10 text-accent' : 'text-text-muted hover:bg-accent/10 hover:text-accent'}`}
                        title="Gerenciar permissões"
                      >
                        <RiShieldLine size={16} />
                      </button>
                      {deleteConfirmId === member.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            aria-label="Confirmar exclusão"
                            onClick={() => confirmDelete(member.id)}
                            className="rounded-lg bg-danger p-2 text-danger-fg shadow-lg shadow-danger/20"
                          >
                            <RiCheckLine size={14} />
                          </button>
                          <button
                            aria-label="Cancelar exclusão"
                            onClick={() => setDeleteConfirmId(null)}
                            className="rounded-lg bg-surface-2 p-2 text-text-secondary"
                          >
                            <RiCloseLine size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label="Excluir membro"
                          onClick={() => setDeleteConfirmId(member.id)}
                          className="flex items-center justify-center rounded-xl border border-border bg-bg p-2 text-text-muted transition-all hover:border-danger/30 hover:bg-danger/10 hover:text-danger min-h-10 min-w-10"
                        >
                          <RiDeleteBin6Line size={14} />
                        </button>
                      )}
                    </>
                  )}
                  {isEmployee && member.id === currentAdminId && (
                    <span className="px-2 text-2xs text-text-muted">Você</span>
                  )}
                  {!isEmployee && (
                    <button
                      type="button"
                      aria-label={`Detalhes de ${member.name}`}
                      aria-expanded={isOwnerRowExpanded}
                      onClick={toggleOwnerRow}
                      className="cursor-pointer before:absolute before:inset-0 before:rounded-lg focus-visible:before:ring-2 focus-visible:before:ring-inset focus-visible:before:ring-focus"
                    >
                      <ChevronDown
                        size={14}
                        className={`text-text-muted transition-transform ${
                          isOwnerRowExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>
              </div>

              {isOwnerRowExpanded && !isEmployee && (
                <div className="animate-fade-in-down border-t border-border px-3 pb-3 pt-2">
                  <p className="text-xs text-text-secondary">
                    {member.role === 'MASTER_ADMIN'
                      ? 'Administrador da plataforma com acesso total.'
                      : 'Como dono, você tem acesso completo ao painel e às configurações do salão.'}
                  </p>
                  <MemberAreas team={teamAreas} memberId={member.id} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      to="/app/profile"
                      className="inline-flex min-h-9 items-center rounded-lg border border-border bg-bg px-3 text-xs font-bold text-text-primary hover:border-accent/50"
                    >
                      Editar perfil
                    </Link>
                    {member.role === 'OWNER' && (
                      <Link
                        to="/app/settings?section=shop"
                        className="inline-flex min-h-9 items-center rounded-lg border border-accent/40 bg-accent/10 px-3 text-xs font-bold text-accent hover:bg-accent/15"
                      >
                        Configurações do salão
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {editingId === member.id && isEmployee && (
                <form
                  onSubmit={editForm.handleSubmit(handleSaveEdit)}
                  autoComplete="off"
                  className="animate-fade-in-down space-y-3 border-t border-border px-3 pb-3 pt-3"
                >
                  <p className="text-2xs font-bold uppercase text-text-muted">Editar dados</p>
                  <MemberAreas team={teamAreas} memberId={member.id} />
                  <Field label="Nome" error={editForm.formState.errors.name?.message}>
                    <input
                      type="text"
                      className={
                        editForm.formState.errors.name ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                      }
                      {...editForm.register('name')}
                    />
                  </Field>
                  <div className={FORM_GRID}>
                    <Field label="E-mail" error={editForm.formState.errors.email?.message}>
                      <input
                        type="email"
                        autoComplete="off"
                        className={
                          editForm.formState.errors.email ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                        }
                        {...editForm.register('email')}
                      />
                    </Field>
                    <Field
                      label="CPF"
                      hint="Deixe em branco para manter o atual."
                      error={editForm.formState.errors.cpf?.message}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Somente números"
                        className={
                          editForm.formState.errors.cpf ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                        }
                        {...editForm.register('cpf')}
                      />
                    </Field>
                  </div>
                  <Field
                    label="WhatsApp"
                    hint="Recebe os atendimentos do dia e pode ver e marcar a agenda pelo WhatsApp."
                    error={editForm.formState.errors.phone?.message}
                  >
                    <input
                      type="tel"
                      placeholder="DDD + número"
                      className={
                        editForm.formState.errors.phone ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                      }
                      {...editForm.register('phone')}
                    />
                  </Field>
                  <Field
                    label="Nova senha"
                    hint="Deixe em branco para manter a atual. Ao trocar, o funcionário precisa entrar de novo."
                    error={editForm.formState.errors.password?.message}
                  >
                    <input
                      type="password"
                      autoComplete="new-password"
                      className={
                        editForm.formState.errors.password ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                      }
                      {...editForm.register('password')}
                    />
                  </Field>
                  <div className={FORM_FOOTER}>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex-1"
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" loading={editSaving} className="flex-1">
                      Salvar
                    </Button>
                  </div>
                </form>
              )}

              {isPermissionsExpanded && isEmployee && (
                <div className="animate-fade-in-down border-t border-border px-3 pb-3 pt-2">
                  <p className="mb-2 text-2xs font-bold uppercase text-text-muted">Permissões</p>
                  <div className="grid grid-cols-2 gap-1">
                    {ALL_PERMISSIONS.map(perm => (
                      <label
                        key={perm}
                        className={`flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors ${
                          memberPerms.includes(perm)
                            ? 'bg-accent/10 text-accent'
                            : 'text-text-muted hover:bg-surface-2'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={memberPerms.includes(perm)}
                          disabled={permissionsSaving}
                          onChange={() => handleTogglePermission(member.id, perm)}
                          className="sr-only"
                        />
                        <div
                          className={`flex h-3 w-3 flex-shrink-0 items-center justify-center rounded border ${memberPerms.includes(perm) ? 'border-accent bg-accent' : 'border-border'}`}
                        >
                          {memberPerms.includes(perm) && (
                            <RiCheckLine size={10} className="text-accent-fg" />
                          )}
                        </div>
                        <span className="leading-tight">{PERMISSION_LABELS[perm]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {staff.length === 0 && (
          <p className="py-4 text-center text-sm text-text-muted">Nenhum membro na equipe.</p>
        )}
      </div>
    </div>
  );
};
