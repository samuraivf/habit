import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { DefaultValues, Resolver } from 'react-hook-form';

import { useLatestSubmit } from '@/hooks/use-latest-submit';
import { useShownBusy } from '@/hooks/use-shown-busy';
import { useClients } from '@/lib/api-context';

import { changeBoard } from '../api/boards';
import type { BoardChanges } from '../api/boards';
import { boardChangeMessage } from '../errors';
import type { Board } from '../types';
import { latestVersion } from '../utils/version';
import { useRefreshAfterFailedChange, useRefreshBoards } from './use-boards';

export type BoardChange<Values extends BoardChanges> = {
  resolver: Resolver<Values>;
  values: Values & DefaultValues<Values>;
  same: (left: Values, right: Values) => boolean;
  failure: string;
};

export function useBoardChangeForm<Values extends BoardChanges>(
  board: Board,
  change: BoardChange<Values>,
  onClose: () => void,
) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const refreshAfterFailure = useRefreshAfterFailedChange();

  const form = useForm<Values, unknown, Values>({
    resolver: change.resolver,
    mode: 'onTouched',
    defaultValues: change.values,
  });

  const savedVersion = useRef(board.version);
  const savedValues = useRef<Values>(change.values);

  const latest = useLatestSubmit(
    form,
    async (values) => {
      if (change.same(values, savedValues.current)) {
        return true;
      }

      try {
        savedVersion.current = await changeBoard(
          clients,
          { ...board, version: latestVersion(board.version, savedVersion.current) },
          values,
        );
        savedValues.current = values;
        await refresh();

        return true;
      } catch (error: unknown) {
        await refreshAfterFailure(error);
        form.setError('root', { message: boardChangeMessage(error, change.failure) });

        return false;
      }
    },
    onClose,
  );

  return {
    form,
    saving: useShownBusy(latest.pending),
    savedEarlier: latest.savedEarlier !== null,
    submit: latest.submit,
    close: () => {
      if (form.formState.errors.root) {
        void refresh();
      }

      onClose();
    },
  };
}
