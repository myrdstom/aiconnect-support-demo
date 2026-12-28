import { builtInMessages } from '@tensorpass/aiconnect-react';
import type { PickerMessages } from '@tensorpass/aiconnect-react';

// AI Connect's own words, but for the steps that ask the visitor to choose an AI and then to approve this site. The
// approval is in the wallet's own window, which no site can place, so the page says to look for it.
export const CONNECT_MESSAGES: PickerMessages = {
  ...builtInMessages.en,
  title: 'Choose the AI that will help you',
  waitingTitle: 'Approve Kestrel Audio in {wallet}',
  waitingText: 'It has opened a window of its own. You only need to do this once. '
    + 'This page carries on by itself when you are done.',
};
