import { simulate, prepare, type Network } from "./engine";
let net: Network;
self.onmessage = ({ data }) => {
  if (data.network) net = prepare(data.network);
  postMessage({ time: data.time, runs: simulate(net, data.time) });
};
