import { API_ENDPOINTS } from "./Endpoint";
import axios from "axios";
import { ResponseEnum } from "./constant";
const REACT_APP_API_BASE_URL = process.env.REACT_APP_API_BASE_URL;
const getToken = () => localStorage.getItem("access_token");

export const registerUser = async (object) => {
  try {
    if (!REACT_APP_API_BASE_URL) {
      console.error("REACT_APP_API_BASE_URL is not defined");
      throw new Error("API base URL is not configured");
    }

    const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.REGISTER_USER}`;
    console.log("Register URL:", url);
    console.log("Register payload:", object);

    const response = await axios.post(url, object, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (response && response.data) {
      return response.data;
    }
    return { success: false, message: "Empty response from server" };
  } catch (error) {
    // Axios specific details
    try {
      if (axios.isAxiosError(error)) {
        console.error("Registration Axios Error:", error.toJSON());
        if (error.response) {
          console.error("Response data:", error.response.data);
          console.error("Response status:", error.response.status);
          return {
            success: false,
            message:
              error.response.data?.message ||
              error.response.data?.msg ||
              error.message,
            status: error.response.status,
            data: error.response.data,
          };
        }
        if (error.request) {
          console.error("No response received, request:", error.request);
          return { success: false, message: "No response from server" };
        }
      }
    } catch (loggingError) {
      console.error("Error while logging registration error:", loggingError);
    }

    console.error("Registration Error:", error);
    return { success: false, message: error.message };
  }
};

export const loginUser = async (object) => {
  try {
    const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.LOGIN_USER}`;
    console.log(url);
    const response = await axios.post(url, object, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    console.log("data from login", response);
    console.log(response.status === ResponseEnum.STATUS, "response.status");
    console.log(
      response.data.success === ResponseEnum.SUCCESS,
      "response .success"
    );
    if (response.data.success === ResponseEnum.SUCCESS) {
      console.log("data from login1", response.data);
      return response.data;
    } else {
      console.log("Full response data from login:", response.data);
      throw new Error(response.data.message || "Invalid email or password");
    }
  } catch (error) {
    console.error("Login Error:", error);
    throw error;
    // return { success: false, message: error.message };
  }
};

export const updateUser = async (id, updateData) => {
  try {
    const token = getToken();
    if (!token) throw new Error("Missing token");

    const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.UPDATE_USER_BY_Id}${id}`;

    const response = await axios.put(url, updateData, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Update User Error:", error.response?.data || error.message);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.response?.data?.msg ||
        error.message,
      status: error.response?.status,
    };
  }
};



export const getUser = async () => {
  try {
    const token = getToken();
    if (!token) throw new Error("Missing token");

    const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.GET_USER}`;

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Error in getUser API:", error);
    return { success: false, message: error.message };
  }
};


// export const deleteUser = async (token, id) => {
//   try {
//     if (!token) throw new Error("Missing token");
//     const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.DELETE_USER_BY_ID}${id}`;
//     console.log(url, "url of delete account");
//     const response = await axios.delete(url, {
//       headers: {
//         Authorization: `Bearer ${token}`,
//         "Content-Type": "application/json",
//       },
//     });
//     if (response.status === ResponseEnum.STATUS) {
//       console.log(response.data, "success in deleting user data");
//       return response.data;
//     }
//   } catch (error) {
//     console.error("Error in deleteUser API:", error);
//     return { success: false, message: error.message };
//   }
// };
export const deleteUser = async (id) => {
  try {
    const token = getToken();
    if (!token) throw new Error("Missing token");

    const url = `${REACT_APP_API_BASE_URL}${API_ENDPOINTS.DELETE_USER_BY_ID}${id}`;

    const response = await axios.delete(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Error in deleteUser API:", error);
    return { success: false, message: error.message };
  }
};


