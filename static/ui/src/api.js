import { invoke } from '@forge/bridge';

export async function call(name, payload) {
  const { data, error } = await invoke(name, payload);
  if (error) throw new Error(error);
  return data;
}
