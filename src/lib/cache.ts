// Cache em memória (some ao fechar/recarregar a aba). Serve para "mostrar o que já temos na hora e atualizar por baixo":
// ao voltar para uma tela já visitada, a lista aparece instantaneamente e a consulta ao servidor roda em seguida,
// trocando pelos dados novos. Nada de dado sensível fica guardado no disco, e a chave sempre inclui quem está logado.
const store = new Map<string, unknown>()

export const peek = <T>(key: string): T | undefined => store.get(key) as T | undefined
export const remember = <T>(key: string, value: T): T => { store.set(key, value); return value }
export const forget = (key: string) => { store.delete(key) }
export const forgetAll = () => store.clear()
