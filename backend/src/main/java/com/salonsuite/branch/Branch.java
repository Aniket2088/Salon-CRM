package com.salonsuite.branch;

import com.salonsuite.common.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.LinkedHashSet;
import java.util.Set;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "branches")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Branch extends BaseEntity {

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String code;

    private String address;
    private String city;
    private String phone;
    private String email;

    @Builder.Default
    @Column(nullable = false)
    private LocalTime openingTime = LocalTime.of(9, 0);

    @Builder.Default
    @Column(nullable = false)
    private LocalTime closingTime = LocalTime.of(21, 0);

    @Builder.Default
    @Column(nullable = false)
    private int slotMinutes = 15;

    @Builder.Default
    @Column(nullable = false)
    private boolean active = true;

    /** Branch-wide weekly closures, e.g. every Monday. */
    @Builder.Default
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "branch_weekly_off", joinColumns = @JoinColumn(name = "branch_id"))
    @Column(name = "day_of_week", nullable = false)
    @Enumerated(EnumType.STRING)
    private Set<DayOfWeek> weeklyOffDays = new LinkedHashSet<>();
}
