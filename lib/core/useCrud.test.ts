import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCrud } from './useCrud.js';
import { useFields } from './useFields.js';

type Item = { _id?: string; name: string; __preview?: boolean; note?: string };

type Sent = { method: string; url: string; body: Record<string, unknown> };

let sent: Sent[] = [];

beforeEach(() => {
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: { method: string; body?: string }) => {
      sent.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : {} });
      return { status: 200, json: async () => ({ _id: 'new', name: 'saved' }) };
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useCrud body', () => {
  it('leaves omitKeys out of a POST', async () => {
    const { result } = renderHook(() =>
      useCrud<Item>('items', { name: 'a', __preview: true }, { idKey: '_id', disableAutoSave: true, omitKeys: ['__preview'] })
    );
    await act(async () => {
      await result.current.save();
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].method).toBe('POST');
    expect(sent[0].body).toEqual({ name: 'a' });
  });

  it('leaves omitKeys out of a PATCH and keeps the other edited keys', async () => {
    const { result } = renderHook(() =>
      useCrud<Item>('items', { _id: '1', name: 'a' }, { idKey: '_id', disableAutoSave: true, omitKeys: ['__preview'] })
    );
    act(() => {
      result.current.set('__preview')(true);
      result.current.set('name')('b');
    });
    await act(async () => {
      await result.current.save();
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].method).toBe('PATCH');
    expect(sent[0].body).toEqual({ name: 'b' });
  });

  it('lets omitKeys win over forcePatch', async () => {
    const { result } = renderHook(() =>
      useCrud<Item>(
        'items',
        { _id: '1', name: 'a', __preview: true },
        { idKey: '_id', disableAutoSave: true, forcePatch: ['__preview', 'note'], omitKeys: ['__preview'] }
      )
    );
    act(() => {
      result.current.set('name')('b');
    });
    await act(async () => {
      await result.current.save();
    });
    expect(sent[0].body).toEqual({ name: 'b', note: undefined });
    expect('__preview' in sent[0].body).toBe(false);
  });

  it('sends no request when only a form-only key was edited', async () => {
    const { result } = renderHook(() =>
      useCrud<Item>('items', { _id: '1', name: 'a' }, { idKey: '_id', omitKeys: ['__preview'] })
    );
    await act(async () => {
      result.current.set('__preview')(true);
    });
    expect(sent).toHaveLength(0);
    expect(result.current.state.busy).toBe(false);
  });

  it('runs parseBody after omitKeys, with the method and id, on POST and PATCH', async () => {
    const parseBody = vi.fn((body: Partial<Item>, info: { method: string; id?: unknown }) => ({
      ...body,
      note: `${info.method}:${String(info.id)}`,
    }));
    const post = renderHook(() =>
      useCrud<Item>('items', { name: 'a', __preview: true }, { idKey: '_id', disableAutoSave: true, omitKeys: ['__preview'], parseBody })
    );
    await act(async () => {
      await post.result.current.save();
    });
    expect(parseBody).toHaveBeenLastCalledWith({ name: 'a' }, { method: 'POST', id: undefined });
    expect(sent[0].body).toEqual({ name: 'a', note: 'POST:undefined' });

    const patch = renderHook(() =>
      useCrud<Item>('items', { _id: '1', name: 'a' }, { idKey: '_id', disableAutoSave: true, omitKeys: ['__preview'], parseBody })
    );
    act(() => {
      patch.result.current.set('name')('b');
      patch.result.current.set('__preview')(true);
    });
    await act(async () => {
      await patch.result.current.save();
    });
    expect(parseBody).toHaveBeenLastCalledWith({ name: 'b' }, { method: 'PATCH', id: '1' });
    expect(sent[1].body).toEqual({ name: 'b', note: 'PATCH:1' });
  });

  it('sends what it did before when no option is used', async () => {
    const post = renderHook(() => useCrud<Item>('items', { name: 'a', __preview: true }, { idKey: '_id', disableAutoSave: true }));
    await act(async () => {
      await post.result.current.save();
    });
    expect(sent[0].body).toEqual({ name: 'a', __preview: true });

    const patch = renderHook(() => useCrud<Item>('items', { _id: '1', name: 'a' }, { idKey: '_id', disableAutoSave: true }));
    act(() => {
      patch.result.current.set('name')('b');
    });
    await act(async () => {
      await patch.result.current.save();
    });
    expect(sent[1].body).toEqual({ name: 'b' });
  });
});

describe('useFields formOnly', () => {
  const schema = {
    name: { defaultValue: '' },
    __preview: { defaultValue: false, formOnly: true },
    note: { defaultValue: '' },
  };

  it('does not send formOnly fields, and merges them with omitKeys', async () => {
    const { result } = renderHook(() =>
      useFields<Item, unknown, {}>('items', {}, schema, { idKey: '_id', disableAutoSave: true, omitKeys: ['note'] })
    );
    act(() => {
      result.current.setField('name')('a');
      result.current.setField('__preview')(true);
      result.current.setField('note')('x');
    });
    await act(async () => {
      await result.current.save();
    });
    expect(sent[0].method).toBe('POST');
    expect(sent[0].body).toEqual({ name: 'a' });
  });

  it('keeps the formOnly value in the form after a save', async () => {
    const { result } = renderHook(() =>
      useFields<Item, unknown, {}>('items', {}, schema, { idKey: '_id', disableAutoSave: true, dontSetStateOnPost: true })
    );
    act(() => {
      result.current.setField('__preview')(true);
    });
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.getField('__preview').value).toBe(true);
  });
});
