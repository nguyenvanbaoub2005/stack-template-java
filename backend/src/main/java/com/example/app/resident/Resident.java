package com.example.app.resident;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/** 利用者（入居者）。 */
@Entity
@Table(name = "residents")
public class Resident {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private String name;

  private String room;

  @Column(name = "care_level")
  private Integer careLevel;

  private String notes;

  @Column(name = "created_by", nullable = false, updatable = false)
  private Long createdBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt;

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt;

  protected Resident() {}

  public Resident(String name, String room, Integer careLevel, String notes, Long createdBy) {
    this.name = name;
    this.room = room;
    this.careLevel = careLevel;
    this.notes = notes;
    this.createdBy = createdBy;
    this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
    this.updatedAt = this.createdAt;
  }

  public void update(String name, String room, Integer careLevel, String notes) {
    this.name = name;
    this.room = room;
    this.careLevel = careLevel;
    this.notes = notes;
    this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
  }

  public Long getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public String getRoom() {
    return room;
  }

  public Integer getCareLevel() {
    return careLevel;
  }

  public String getNotes() {
    return notes;
  }
}
