import { configureStore } from "@reduxjs/toolkit";
import rootReducer from "./service/reducers";


const store = configureStore({
  reducer: rootReducer,
});

export default store;
