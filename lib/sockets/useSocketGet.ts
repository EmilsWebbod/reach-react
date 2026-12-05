import {IReachOptions} from '@ewb/reach';
import { useGet, IUseGetRet, IUseGetProps } from '../core/index.js';
import { IUseSocketProps, userSocketPropsToParams, useSocketNamespace } from './useSocketNamespace.js';

export type IUseSocketGetProps<T> = IUseGetProps<T>;

export function useSocketGet<T extends object, E, B extends any[]>(
  path: string,
  socketProps: IUseSocketProps<T, B>,
  readProps: IUseSocketGetProps<T>,
  reachOptions?: Omit<IReachOptions, 'method'>
): IUseGetRet<T, E> {
  const field = useGet<T, E>(path, readProps, reachOptions);

  useSocketNamespace(
    ...userSocketPropsToParams<T, B>(socketProps, field[1] as T),
    (...events) => {
      const data = socketProps.toData(...events) as T;
      field[2]((s) => ({ ...s, data: { ...s.data, ...data } }));
    },
    socketProps.filter(field[1] as T)
  );

  return field;
}
