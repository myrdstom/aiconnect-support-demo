import { useCallback, useEffect, useRef } from 'react';
import { answeringState } from '@tensorpass/aiconnect';
import { useAiConnect } from '@tensorpass/aiconnect-react';

/**
 * Sends a question at once when an AI can answer it. Otherwise the visitor first chooses one in AI Connect's window
 * over the page, and the question goes out when that AI connects. Closing the window drops the question.
 */
export function useAskOnceConnected(send: (question: string) => void): (question: string) => void {
  const { state, isPickerOpen, openPicker, closePicker } = useAiConnect();
  const waiting = useRef<string | null>(null);
  const canAnswer = answeringState(state) !== null;

  useEffect(() => {
    const question = waiting.current;
    if (question === null) {
      return;
    }
    if (canAnswer) {
      waiting.current = null;
      closePicker();
      send(question);
    } else if (!isPickerOpen) {
      waiting.current = null;
    }
  }, [canAnswer, isPickerOpen, closePicker, send]);

  return useCallback((question: string) => {
    if (canAnswer) {
      send(question);
    } else {
      waiting.current = question;
      openPicker();
    }
  }, [canAnswer, openPicker, send]);
}
