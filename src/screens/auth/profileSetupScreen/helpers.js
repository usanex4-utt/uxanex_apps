import { View, Text } from "react-native";

export const STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export const Field = ({ label, children }) => (
  <View style={{ marginBottom: 17 }}>
    <Text style={{ color: "#f4f4f4", fontSize: 13, fontWeight: "600", marginBottom: 8 }}>
      {label}
    </Text>
    {children}
  </View>
);

export const inputStyle = {
  minHeight: 50,
  borderWidth: 1,
  borderColor: "#303030",
  borderRadius: 11,
  backgroundColor: "#000000",
  color: "#ffffff",
  paddingHorizontal: 14,
  fontSize: 14,
};
