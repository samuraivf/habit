import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useLatestSubmit } from '@/hooks/use-latest-submit';
import { useShownBusy } from '@/hooks/use-shown-busy';
import { validationMessageOr } from '@/lib/api-client';
import { useClients } from '@/lib/api-context';

import { createBoard } from '../api/boards';
import { boardSchema } from '../schemas';
import type { BoardColor, BoardInput } from '../types';
import { sameBoardInput } from '../utils/board-input';
import { leastUsedColor } from '../utils/colors';
import { presetFor } from '../utils/units';
import { useRefreshBoards } from './use-boards';

type UnconfirmedBoard = {
  input: BoardInput;
  requestId: string;
};

const defaults: BoardInput = {
  name: '',
  unit: '',
  clickAmount: '1',
  color: 'teal',
};

export function useBoardForm(usedColors: readonly BoardColor[]) {
  const create = useCreateBoard();
  const [open, setOpen] = useState(false);

  const form = useForm<BoardInput>({
    mode: 'onTouched',
    resolver: zodResolver(boardSchema),
    defaultValues: defaults,
  });

  const latest = useLatestSubmit(
    form,
    async (input) => {
      try {
        await create(input);

        return true;
      } catch (error: unknown) {
        form.setError('root', {
          message: validationMessageOr(
            error,
            'The board was not confirmed. Submit again to retry; it will not be created twice.',
          ),
        });

        return false;
      }
    },
    () => {
      form.reset(defaults);
      setOpen(false);
    },
    { saveResubmit: false },
  );

  function start() {
    if (!form.formState.isDirty) {
      form.reset({ ...defaults, color: leastUsedColor(usedColors) });
    }

    setOpen(true);
  }

  function chooseUnit(unit: string) {
    const { isDirty, isTouched } = form.getFieldState('clickAmount');

    form.setValue('unit', unit, { shouldDirty: true, shouldTouch: true, shouldValidate: true });

    if (!isDirty) {
      form.setValue('clickAmount', presetFor(unit)?.tap ?? '1');
    }

    if (isTouched || isDirty) {
      void form.trigger('clickAmount');
    }
  }

  return {
    form,
    open,
    setOpen,
    start,
    saving: useShownBusy(latest.pending),
    created: latest.savedEarlier?.name ?? null,
    submit: latest.submit,
    chooseUnit,
  };
}

function useCreateBoard(): (input: BoardInput) => Promise<void> {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const unconfirmed = useRef<UnconfirmedBoard | null>(null);

  return useCallback(
    async (input: BoardInput) => {
      const previous = unconfirmed.current;
      const requestId =
        previous && sameBoardInput(previous.input, input)
          ? previous.requestId
          : crypto.randomUUID();

      unconfirmed.current = { input, requestId };
      await createBoard(clients, input, requestId);
      unconfirmed.current = null;
      await refresh();
    },
    [clients, refresh],
  );
}
