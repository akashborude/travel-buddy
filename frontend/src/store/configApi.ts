import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react'
import { api, errorMessage } from '@/lib/api'
import type { PublicConfig } from '@/lib/types'

export const configApi = createApi({
  reducerPath: 'configApi',
  baseQuery: fakeBaseQuery<string>(),
  endpoints: builder => ({
    getConfig: builder.query<PublicConfig, void>({
      async queryFn() {
        try { return { data: await api.get<PublicConfig>('/config') } }
        catch (error) { return { error: errorMessage(error) } }
      },
    }),
  }),
})
