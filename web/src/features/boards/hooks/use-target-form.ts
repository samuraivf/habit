import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';

import { useLatestSubmit } from '@/hooks/use-latest-submit';
import { useShownBusy } from '@/hooks/use-shown-busy';
import { useClients } from '@/lib/api-context';

import { setBoardTarget } from '../api/boards';
import { boardChangeMessage } from '../errors';
import { targetSchema } from '../schemas';
import type { Board, Period, Target, TargetInput } from '../types';
import { latestVersion } from '../utils/version';
import { useRefreshAfterFailedChange, useRefreshBoards } from './use-boards';

export function useTargetForm(board: Board, onClose: () => void) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const refreshAfterFailure = useRefreshAfterFailedChange();
  const savedVersion = useRef(board.version);

  const form = useForm<TargetInput>({
    mode: 'onTouched',
    resolver: zodResolver(targetSchema(board)),
    defaultValues: {
      period: board.target?.period ?? 'week',
      amount: board.target?.amount ?? '',
      applyToCurrentPeriod: !board.target,
    },
  });

  async function save(target: Target | null, applyToCurrentPeriod: boolean): Promise<boolean> {
    form.clearErrors('root');

    try {
      savedVersion.current = await setBoardTarget(
        clients,
        { ...board, version: latestVersion(board.version, savedVersion.current) },
        target,
        applyToCurrentPeriod,
      );
      await refresh();

      return true;
    } catch (error: unknown) {
      await refreshAfterFailure(error);
      form.setError('root', {
        message: boardChangeMessage(error, 'The target change was not confirmed. Try again.'),
      });

      return false;
    }
  }

  function choosePeriod(period: Period) {
    form.setValue('period', period, { shouldDirty: true });

    if (form.getFieldState('amount').isTouched) {
      void form.trigger('amount');
    }
  }

  const latest = useLatestSubmit(
    form,
    async ({ period, amount, applyToCurrentPeriod }) =>
      save({ period, amount }, applyToCurrentPeriod),
    onClose,
  );

  return {
    form,
    choosePeriod,
    saving: useShownBusy(latest.runningKind === 'submit'),
    removing: useShownBusy(latest.runningKind === 'action'),
    savedEarlier: latest.savedEarlier !== null,
    submit: latest.submit,
    remove: async () =>
      latest.exclusive(async () => save(null, form.getValues('applyToCurrentPeriod')), onClose),
    close: () => {
      if (form.formState.errors.root) {
        void refresh();
      }

      onClose();
    },
  };
}
