// The step between Get help and the chat: which item it is, and what is wrong with it. It lies where the chat's panel
// opens, so the chat takes its place without moving.

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAiConnect } from '@tensorpass/aiconnect-react';
import { useBackend } from '../../services/backend.ts';
import type { GuideSummary } from '../../services/backend.ts';
import { ProductPhoto } from '../../components/ProductPhoto.tsx';
import type { HelpItem } from './support.ts';

// The problem each guide solves, in a customer's words. A guide about something else has none.
const PROBLEMS: Record<string, string> = {
  charging: 'It will not charge',
  'sound-in-one-ear': 'One side is silent',
  'connection-drops': 'The sound cuts out',
  'bluetooth-pairing': 'It will not pair',
  'microphone-too-quiet': 'The microphone is too quiet',
  'wifi-setup': 'It will not join the Wi-Fi',
  'noise-and-distortion': 'It hums or crackles',
  'noise-cancelling': 'Noise cancelling seems weak',
  'battery-life': 'The battery runs out quickly',
};
const MAX_CHOICES = 5;

const sentence = (text: string) => /[.!?]$/.test(text) ? text : `${text}.`;

function questionAbout({ name, order }: HelpItem, problem: string): string {
  const details = order ? ` My order number is ${order.number} and my email is ${order.email}.` : '';
  return `My ${name} has a problem. ${sentence(problem)}${details}`;
}

export interface HelpStepProps {
  item: HelpItem;
  // It takes the place of the open chat, so it appears without moving.
  inPlace: boolean;
  onAsk: (question: string) => void;
  onClose: () => void;
}

export function HelpStep({ item, inPlace, onAsk, onClose }: HelpStepProps) {
  const { data, error } = useBackend<{ guides: GuideSummary[] }>(`/api/products/${item.id}`);
  const { isPickerOpen } = useAiConnect();
  const [text, setText] = useState('');
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    heading.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, []);

  // The window to choose an AI lies over this step, and takes the Escape while it is open.
  useEffect(() => {
    if (isPickerOpen) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, isPickerOpen]);

  const ask = (problem: string) => onAsk(questionAbout(item, problem));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) {
      ask(text.trim());
    }
  };
  const choices = Object.keys(PROBLEMS).filter((slug) => data?.guides.some((guide) => guide.slug === slug));
  return (
    <section className={inPlace ? 'help-step in-place' : 'help-step'} role="dialog" aria-labelledby={headingId}>
      <div className="help-item">
        <ProductPhoto id={item.id} shown="thumbnail" />
        <span>
          <strong>{item.name}</strong>
          {item.order ? <small>Order {item.order.number}</small> : null}
        </span>
        <button type="button" className="quiet" onClick={onClose}>Close</button>
      </div>
      <h2 id={headingId} ref={heading} tabIndex={-1}>What is wrong with it?</h2>
      <ul aria-busy={!data && !error}>
        {choices.slice(0, MAX_CHOICES).map((slug) => (
          <li key={slug}>
            <button type="button" className="quiet" onClick={() => ask(PROBLEMS[slug]!)}>{PROBLEMS[slug]}</button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        <label>
          Or describe it
          <input value={text} maxLength={500} onChange={(event) => setText(event.target.value)} />
        </label>
        <button type="submit" className="button">Ask the assistant</button>
      </form>
    </section>
  );
}
