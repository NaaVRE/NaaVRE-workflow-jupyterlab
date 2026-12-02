import { createContext, createElement, ReactNode } from 'react';
import {
  defaultUserInfo,
  IUserInfo,
  useUserInfo
} from '../../hooks/use-user-info';

export const UserInfoContext = createContext<IUserInfo>(defaultUserInfo);

export function UserInfoProvider({ children }: { children: ReactNode }) {
  const userInfo = useUserInfo();

  return createElement(UserInfoContext.Provider, { value: userInfo }, children);
}
