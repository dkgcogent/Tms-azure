import type { ModuleRole } from '@cogent/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/ui';
import { ApiError } from '@/lib/http';
import type { UserDetails } from '../schemas';
import { usersKeys, usersService } from '../services/usersService';

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');

interface Callbacks {
  onCreated: (tempPassword: string | null) => void;
  onDetailsSaved: () => void;
  onRolesSaved: (roles: ModuleRole[]) => void;
  onActiveChanged: () => void;
  onPasswordReset: (tempPassword: string) => void;
  onSettled: () => void; // e.g. close a confirm dialog
}

/** All writes for one user (create, details, roles, activate/deactivate, reset). Invalidates the users list. */
export function useUserMutations(userId: number | null, cb: Callbacks) {
  const qc = useQueryClient();
  const toast = useToast();
  const refreshList = () => qc.invalidateQueries({ queryKey: usersKeys.all });
  const fail = (e: unknown) => {
    cb.onSettled();
    toast.error(errorMessage(e));
  };

  const create = useMutation({
    mutationFn: (v: { details: UserDetails; roles: ModuleRole[]; hrmsEmployeeId: number | null }) =>
      usersService.create({
        email: v.details.email,
        fullName: v.details.fullName,
        username: v.details.username || null,
        mobile: v.details.mobile || null,
        roles: v.roles,
        hrmsEmployeeId: v.hrmsEmployeeId,
      }),
    onSuccess: async (r) => {
      await refreshList();
      toast.success(`User ${r.user.name} created`);
      cb.onCreated(r.tempPassword);
    },
    onError: fail,
  });

  const saveDetails = useMutation({
    mutationFn: (v: UserDetails) =>
      usersService.update(userId!, { fullName: v.fullName, username: v.username || null, mobile: v.mobile || null }),
    onSuccess: async () => {
      await refreshList();
      toast.success('Details saved');
      cb.onDetailsSaved();
    },
    onError: fail,
  });

  const saveRoles = useMutation({
    mutationFn: (v: { roles: ModuleRole[]; hrmsEmployeeId: number | null }) => usersService.setRoles(userId!, v.roles, v.hrmsEmployeeId),
    onSuccess: async (u) => {
      await refreshList();
      toast.success('Access updated');
      cb.onRolesSaved(u.roles);
    },
    onError: fail,
  });

  const setActive = useMutation({
    mutationFn: (isActive: boolean) => usersService.update(userId!, { isActive }),
    onSuccess: async (u) => {
      await refreshList();
      cb.onSettled();
      toast.success(u.isActive ? 'User activated' : 'User deactivated');
      cb.onActiveChanged();
    },
    onError: fail,
  });

  const resetPassword = useMutation({
    mutationFn: () => usersService.resetPassword(userId!),
    onSuccess: async (r) => {
      await refreshList();
      cb.onSettled();
      cb.onPasswordReset(r.tempPassword);
    },
    onError: fail,
  });

  return { create, saveDetails, saveRoles, setActive, resetPassword };
}
