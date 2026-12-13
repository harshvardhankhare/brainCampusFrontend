import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: null,
  studentDetails: null,
  studentDetailsLoading: false,
  studentDetailsError: "",
  loading: false,
  initialized: false,
};

const authSlice = createSlice({
  name: "auth",

  initialState,

  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
    },

    setStudentDetails: (state, action) => {
      state.studentDetails = action.payload;
      state.studentDetailsError = "";
    },

    setStudentDetailsLoading: (state, action) => {
      state.studentDetailsLoading = action.payload;
    },

    setStudentDetailsError: (state, action) => {
      state.studentDetailsError = action.payload;
    },

    clearUser: (state) => {
      state.user = null;
      state.studentDetails = null;
      state.studentDetailsLoading = false;
      state.studentDetailsError = "";
    },

    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    setInitialized: (state, action) => {
      state.initialized = action.payload;
    },
  },
});

export const {
  setUser,
  setStudentDetails,
  setStudentDetailsLoading,
  setStudentDetailsError,
  clearUser,
  setLoading,
  setInitialized,
} = authSlice.actions;

export default authSlice.reducer;
