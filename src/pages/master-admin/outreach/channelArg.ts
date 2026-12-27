/** Só envia o argumento quando há número próprio; o principal chama a API como antes. */
export const channelArg = (channel: string): [] | [string] => (channel ? [channel] : []);
