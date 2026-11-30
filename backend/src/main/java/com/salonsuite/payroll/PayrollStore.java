package com.salonsuite.payroll;

import com.salonsuite.appointment.Appointment;
import com.salonsuite.employee.Employee;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/** All payroll database access. */
@Repository
public class PayrollStore {

    @PersistenceContext
    private EntityManager em;

    public void add(Object entity) {
        em.persist(entity);
    }

    public void remove(Object entity) {
        em.remove(entity);
    }

    public void flush() {
        em.flush();
    }

    public Optional<Employee> employee(Long id) {
        return Optional.ofNullable(em.find(Employee.class, id));
    }

    public Optional<Loan> loan(Long id) {
        return Optional.ofNullable(em.find(Loan.class, id));
    }

    public List<Employee> staff(Long branchId) {
        return em.createQuery(
                        "select e from Employee e where e.branch.id = :b and e.active = true order by e.name",
                        Employee.class)
                .setParameter("b", branchId)
                .getResultList();
    }

    public Optional<SalaryStructure> salary(Long employeeId) {
        return em.createQuery("select s from SalaryStructure s where s.employee.id = :e", SalaryStructure.class)
                .setParameter("e", employeeId)
                .getResultStream().findFirst();
    }

    public List<Attendance> attendance(Long employeeId, LocalDate from, LocalDate to) {
        return em.createQuery(
                        "select a from Attendance a where a.employee.id = :e and a.workDate between :f and :t",
                        Attendance.class)
                .setParameter("e", employeeId)
                .setParameter("f", from)
                .setParameter("t", to)
                .getResultList();
    }

    public Optional<DeductionRule> rule(Long branchId) {
        return em.createQuery("select r from DeductionRule r where r.branchId = :b", DeductionRule.class)
                .setParameter("b", branchId)
                .getResultStream().findFirst();
    }

    /** Loans of the staff currently in this branch, newest first. */
    public List<Loan> branchLoans(Long branchId) {
        return em.createQuery(
                        "select l from Loan l where l.employee.branch.id = :b order by l.id desc", Loan.class)
                .setParameter("b", branchId)
                .getResultList();
    }

    public List<Loan> openLoans(Long employeeId, YearMonth month) {
        return em.createQuery("""
                        select l from Loan l
                        where l.employee.id = :e and l.closed = false and l.startMonth <= :m
                        order by l.id
                        """, Loan.class)
                .setParameter("e", employeeId)
                .setParameter("m", month.toString())
                .getResultList();
    }

    public List<CommissionRecord> commissions(Long branchId, YearMonth month) {
        return em.createQuery("""
                        select c from CommissionRecord c
                        where c.branchId = :b and c.payMonth = :m order by c.employee.name
                        """, CommissionRecord.class)
                .setParameter("b", branchId)
                .setParameter("m", month.toString())
                .getResultList();
    }

    /** Every branch's commission for the employee, so a mid-month transfer loses nothing. */
    public List<CommissionRecord> employeeCommissions(Long employeeId, YearMonth month) {
        return em.createQuery(
                        "select c from CommissionRecord c where c.employee.id = :e and c.payMonth = :m",
                        CommissionRecord.class)
                .setParameter("e", employeeId)
                .setParameter("m", month.toString())
                .getResultList();
    }

    public List<Payslip> payslips(Long branchId, YearMonth month) {
        return em.createQuery("""
                        select p from Payslip p
                        where p.branchId = :b and p.payMonth = :m order by p.employee.name
                        """, Payslip.class)
                .setParameter("b", branchId)
                .setParameter("m", month.toString())
                .getResultList();
    }

    public Optional<Payslip> payslip(Long employeeId, YearMonth month) {
        return em.createQuery(
                        "select p from Payslip p where p.employee.id = :e and p.payMonth = :m", Payslip.class)
                .setParameter("e", employeeId)
                .setParameter("m", month.toString())
                .getResultStream().findFirst();
    }

    /** True once the employee's salary for that month can no longer change. */
    public boolean locked(Long employeeId, YearMonth month) {
        return payslip(employeeId, month).map(p -> p.getStatus() != Payslip.Status.DRAFT).orElse(false);
    }

    /** Completed visits are the branch's bills. */
    public List<Appointment> bills(Long branchId, YearMonth month) {
        return em.createQuery("""
                        select distinct a from Appointment a
                        left join fetch a.items
                        where a.branch.id = :b
                          and a.status = com.salonsuite.appointment.AppointmentStatus.COMPLETED
                          and a.startAt >= :f and a.startAt < :t
                        order by a.startAt
                        """, Appointment.class)
                .setParameter("b", branchId)
                .setParameter("f", month.atDay(1).atStartOfDay())
                .setParameter("t", month.plusMonths(1).atDay(1).atStartOfDay())
                .getResultList();
    }
}