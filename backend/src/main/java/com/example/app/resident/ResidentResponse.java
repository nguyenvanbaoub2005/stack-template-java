package com.example.app.resident;

public record ResidentResponse(Long id, String name, String room, Integer careLevel, String notes) {

  static ResidentResponse from(Resident r) {
    return new ResidentResponse(
        r.getId(), r.getName(), r.getRoom(), r.getCareLevel(), r.getNotes());
  }
}
