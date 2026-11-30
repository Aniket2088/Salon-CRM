import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from './api'
import { useAuth } from './auth'
import type { Branch } from '../types'

const BRANCH_KEY = 'salonsuite.branch'

interface WorkspaceContextValue {
  branches: Branch[]
  loading: boolean
  branchId: number | null
  branch: Branch | null
  setBranchId: (id: number) => void
  refreshBranches: () => Promise<void>
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [branchId, setBranchIdState] = useState<number | null>(null)

  const refreshBranches = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<Branch[]>('/api/branches')
      setBranches(data)
      setBranchIdState((current) => {
        if (current && data.some((branch) => branch.id === current)) return current
        const stored = Number(window.localStorage.getItem(BRANCH_KEY))
        if (stored && data.some((branch) => branch.id === stored)) return stored
        if (user?.branchId && data.some((branch) => branch.id === user.branchId)) return user.branchId
        return data[0]?.id ?? null
      })
    } finally {
      setLoading(false)
    }
  }, [user?.branchId])

  useEffect(() => {
    if (!user) return
    void refreshBranches()
  }, [user, refreshBranches])

  const setBranchId = useCallback((id: number) => {
    setBranchIdState(id)
    try {
      window.localStorage.setItem(BRANCH_KEY, String(id))
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo<WorkspaceContextValue>(() => {
    const branch = branches.find((entry) => entry.id === branchId) ?? null
    return { branches, loading, branchId, branch, setBranchId, refreshBranches }
  }, [branches, loading, branchId, setBranchId, refreshBranches])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return context
}
