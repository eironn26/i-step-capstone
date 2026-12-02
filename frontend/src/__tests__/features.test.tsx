import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import toast from 'react-hot-toast';
import { linkify } from '../utils/linkify';
import { GuardedTextarea, GuardedInput, PASTE_WARNING } from '../components/assessment/GuardedFields';
import { computePeriod, computeOverall, parseScore, weightsTotal, DEFAULT_WEIGHTS } from '../utils/grading';

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mount = (el: React.ReactElement) => {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  act(() => { root.render(el); });
  return { host, unmount: () => act(() => root.unmount()) };
};

describe('linkify', () => {
  it('turns URLs into safe new-tab anchors and keeps trailing punctuation outside', () => {
    const host = document.createElement('div'); const root = createRoot(host);
    act(() => { root.render(<p>{linkify('Read https://example.com/a?b=1, then www.test.org. Also javascript:alert(1)')}</p>); });
    const links = Array.from(host.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://example.com/a?b=1', 'https://www.test.org/']);
    links.forEach((a) => { expect(a.getAttribute('target')).toBe('_blank'); expect(a.getAttribute('rel')).toContain('noopener'); });
    expect(host.textContent).toContain('www.test.org.');
    expect(host.innerHTML).not.toContain('href="javascript');
  });
});

describe('anti copy-paste', () => {
  beforeEach(() => (toast.error as jest.Mock).mockClear());

  it('blocks paste in a textarea, shows the exact warning, and reports it', () => {
    const cb = jest.fn();
    const { host, unmount } = mount(<GuardedTextarea onPasteBlocked={cb} />);
    const ta = host.querySelector('textarea')!;
    const ev = new Event('paste', { bubbles: true, cancelable: true });
    act(() => { ta.dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
    expect((toast.error as jest.Mock).mock.calls[0][0]).toBe('HOY, BAWAL YAN! Huwag mag-copy-paste ng sagot. Sagutan mo nang sarili mo!');
    expect(PASTE_WARNING).toBe('HOY, BAWAL YAN! Huwag mag-copy-paste ng sagot. Sagutan mo nang sarili mo!');
    expect(cb).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('blocks context-menu/mobile paste (beforeinput) and dropped text on inputs', () => {
    const { host, unmount } = mount(<GuardedInput />);
    const inp = host.querySelector('input')!;
    const bi: any = new Event('beforeinput', { bubbles: true, cancelable: true }); bi.inputType = 'insertFromPaste';
    act(() => { inp.dispatchEvent(bi); });
    expect(bi.defaultPrevented).toBe(true);
    const drop: any = new Event('drop', { bubbles: true, cancelable: true }); drop.dataTransfer = { types: ['text/plain'] };
    act(() => { inp.dispatchEvent(drop); });
    expect(drop.defaultPrevented).toBe(true);
    expect((toast.error as jest.Mock)).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('does NOT interfere with normal typing', () => {
    const { host, unmount } = mount(<GuardedTextarea />);
    const ta = host.querySelector('textarea')!;
    ['insertText', 'insertLineBreak', 'deleteContentBackward', 'insertCompositionText'].forEach((t) => {
      const e: any = new Event('beforeinput', { bubbles: true, cancelable: true }); e.inputType = t;
      act(() => { ta.dispatchEvent(e); });
      expect(e.defaultPrevented).toBe(false);
    });
    const key = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    act(() => { ta.dispatchEvent(key); });
    expect(key.defaultPrevented).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
    unmount();
  });
});

describe('grade calculator', () => {
  it('matches the specified sample midterm computation = 86.88', () => {
    const r = computePeriod({ attendance: 100, quiz: 91.6, participation: 99, exam: 74 }, DEFAULT_WEIGHTS);
    expect(r.components.map((c) => c.weighted)).toEqual([10, 27.48, 19.8, 29.6]);
    expect(r.total).toBe(86.88);
  });
  it('keeps Midterm and Finals separate and uses a configurable overall formula', () => {
    const m = computePeriod({ attendance: 100, quiz: 91.6, participation: 99, exam: 74 }, DEFAULT_WEIGHTS);
    const f = computePeriod({ attendance: 90, quiz: 80, participation: 80, exam: 80 }, DEFAULT_WEIGHTS);
    expect(f.total).toBe(81);
    expect(computeOverall(m, f, { midterm: 50, finals: 50 }).overall).toBe(83.94);
    expect(computeOverall(m, f, { midterm: 40, finals: 60 }).overall).toBe(83.35);
  });
  it('rejects scores outside 0-100 and validates weights', () => {
    expect(parseScore('-1').error).toBeTruthy(); expect(parseScore('100.01').error).toBeTruthy(); expect(parseScore('abc').error).toBeTruthy();
    expect(parseScore('').value).toBeNull(); expect(parseScore('100').value).toBe(100);
    expect(weightsTotal({ attendance: 10, quiz: 30, participation: 20, exam: 40 })).toBe(100);
    expect(weightsTotal({ attendance: 10, quiz: 30, participation: 20, exam: 30 })).toBe(90);
  });
});
