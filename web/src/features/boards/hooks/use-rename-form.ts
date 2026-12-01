import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';

import { useLatestSubmit } from '@/hooks/use-latest-submit';
import { useShownBusy } from '@/hooks/use-shown-busy';
import { useClients } from '@/lib/api-context';

import { renameBoard } from '../api/boards';
import { boardChangeMessage } from '../errors';
import { renameSchema } from '../schemas';
import type { Board, RenameInput } from '../types';
import { latestVersion } from '../utils/version';
import { useRefreshAfterFailedChange, useRefreshBoards } from './use-boards';

export function useRenameForm(board: Board, onClose: () => void) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const refreshAfterFailure = useRefreshAfterFailedChange();

  const form = useForm<RenameInput>({
    resolver: zodResolver(renameSchema),
    mode: 'onTouched',
    defaultValues: { name: board.name },
  });

  const savedVersion = useRef(board.version);
  const savedName = useRef(board.name);

  const latest = useLatestSubmit(
    form,
    async ({ name }) => {
      if (name === savedName.current) {
        return true;
      }

      try {
        savedVersion.current = await renameBoard(
          clients,
          { ...board, version: latestVersion(board.version, savedVersion.current) },
          name,
        );
        savedName.current = name;
        await refresh();

        return true;
      } catch (error: unknown) {
        await refreshAfterFailure(error);
        form.setError('root', {
          message: boardChangeMessage(error, 'The new name was not confirmed. Try again.'),
        });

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
