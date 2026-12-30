import axios from "axios";
import { buildHeaders, buildFileUploadHeaders } from "../helpers/AppHelper";

const url = `${API_BASE_URL}/system/model_settings`;
export const fetchModelSettings = () => axios.get(url, { headers: buildHeaders() });
export const saveModelSettings = (payload) => axios.put(url, payload, { headers: buildHeaders() });
export const testGeneration = (prompt) => axios.post(`${url}/infer`, { prompt }, { headers: buildHeaders() });
export const testEmbedding = (prompt) => axios.post(`${url}/embed`, { prompt }, { headers: buildHeaders() });
export const testFileEmbedding = (file) => {
  const data = new FormData();
  data.append("file", file);
  return axios.post(`${url}/generate_embeddings`, data, { headers: buildFileUploadHeaders() });
};
