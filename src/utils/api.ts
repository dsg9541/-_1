import axios from 'axios';

const APP_ID = import.meta.env.VITE_APP_ID;

const apiClient = axios.create({
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
    "X-App-Id": APP_ID,
  },
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error("API 请求错误:", error);
    if (error.response?.data?.status === 999) {
      throw new Error(error.response.data.msg);
    }
    return Promise.reject(error);
  }
);

const api = {
  ocrImage: (imageBase64: string) =>
    apiClient.post('/api/miaoda/runtime/apicenter/source/proxy/6KmAKxK9aE29irAwt32QRk', 
      `image=${encodeURIComponent(imageBase64)}&language_type=CHN_ENG&detect_direction=false&probability=false`,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-App-Id': APP_ID
        }
      }
    )
};

export default api;
