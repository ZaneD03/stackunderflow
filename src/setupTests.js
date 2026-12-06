
// Extend Jest with DOM-specific assertions.
import '@testing-library/jest-dom';

// Provide encoding APIs required by React Router v7.
import { TextEncoder, TextDecoder } from 'util';

if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = TextEncoder;
}

if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = TextDecoder;
}
