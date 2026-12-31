import { fireEvent, render, screen } from "@testing-library/react-native";

import { EmergencyMedicalCard } from "../components/EmergencyMedicalCard";
import * as permissions from "../utils/permissions";

jest.mock("../utils/permissions", () => ({
  dialEmergencyNumber: jest.fn().mockResolvedValue({ ok: true }),
}));

describe("EmergencyMedicalCard (UI Integration)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders blood type, full name, and medical note clearly", async () => {
    await render(
      <EmergencyMedicalCard
        profile={{
          fullName: "Budi Santoso",
          nik: "3573010101010001",
          bloodType: "O+",
          emergencyContact: "081234567890",
        }}
        medicalNote="Alergi penisilin"
      />,
    );

    expect(screen.getByText("KARTU MEDIS DARURAT")).toBeTruthy();
    expect(screen.getByText("O+")).toBeTruthy();
    expect(screen.getByText("Budi Santoso")).toBeTruthy();
    expect(screen.getByText(/Alergi penisilin/)).toBeTruthy();
  });

  it("calls dialEmergencyNumber when primary contact button is pressed", async () => {
    await render(
      <EmergencyMedicalCard
        profile={{
          fullName: "Siti Aminah",
          nik: "3573010202020002",
          bloodType: "A",
          emergencyContact: "081298765432",
        }}
      />,
    );

    await fireEvent.press(screen.getByText(/Hubungi Kontak Utama/));
    expect(permissions.dialEmergencyNumber).toHaveBeenCalledWith(
      "081298765432",
    );
  });
});
